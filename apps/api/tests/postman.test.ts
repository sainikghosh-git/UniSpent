import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import Ajv from 'ajv';
import { it, expect } from 'vitest';
const root = fileURLToPath(new URL('../../../contracts/', import.meta.url));
const docs = JSON.parse(
  execFileSync(
    'python3',
    [
      '-c',
      "import yaml,json; print(json.dumps([yaml.safe_load(open(p+'.yaml')) for p in ['openapi','auth']]))",
    ],
    { cwd: root, encoding: 'utf8' },
  ),
);
const collection = JSON.parse(readFileSync(root + 'postman/collection.json', 'utf8'));
const items = collection.item.slice(-2).flatMap((folder: { item: unknown[] }) => folder.item);
it('resolves application and auth references and checks all Postman methods, paths, templates and required headers', () => {
  for (const d of docs) {
    const refs = JSON.stringify(d).matchAll(/"\$ref":"#\/([^"]+)"/g);
    for (const [, ref] of refs)
      expect(
        ref!.split('/').reduce((o, k) => o?.[k], d),
        ref,
      ).toBeDefined();
  }
  const spec = docs[0],
    validator = new Ajv({ logger: false, unknownFormats: 'ignore', schemaId: 'auto' });
  validator.addSchema(spec, 'api');
  const seen = new Set();
  for (const [path, methods] of Object.entries(spec.paths))
    for (const [method, op] of Object.entries(methods as Record<string, any>)) {
      const key = op.operationId;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      const item = items.find((x: { name: string }) => x.name === key);
      expect(item, key).toBeDefined();
      const req = item.request;
      expect(req.method, key).toBe(method.toUpperCase());
      expect(req.url.replace('{{baseUrl}}', '').replace(/{{\w+}}/g, ':param'), key).toBe(
        path.replace(/{\w+}/g, ':param'),
      );
      for (const p of op.parameters ?? [])
        if (p.in === 'header' && p.required)
          expect(
            req.header.some((h: { key: string }) => h.key === p.name),
            key,
          ).toBe(true);
      for (const event of item.event) new Script(event.script.exec.join('\n'));
      const content = op.requestBody?.content;
      if (content?.['multipart/form-data'])
        expect(req.body.formdata.map((x: { key: string }) => x.key)).toEqual(['storeOriginal', 'file']);
      const schema = content?.['application/json']?.schema;
      if (!schema) continue;
      const payload = JSON.parse(
        req.body.raw
          .replaceAll('{{today}}', '2026-01-01')
          .replaceAll('{{endDate}}', '2026-01-08')
          .replaceAll('{{inviteEmail}}', 'fixture@example.invalid')
          .replace(/{{\w+}}/g, '00000000-0000-4000-8000-000000000001'),
      );
      const validate = validator.compile(
        JSON.parse(JSON.stringify(schema).replaceAll('"#/components/', '"api#/components/')),
      );
      expect(validate(payload), key + ' ' + validator.errorsText(validate.errors)).toBe(true);
    }
  expect(seen.size).toBe(107);
  expect(items).toHaveLength(107);
}, 20000);

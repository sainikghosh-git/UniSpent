import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const spec = JSON.parse(
  execFileSync(
    'python3',
    ['-c', "import yaml,json;print(json.dumps(yaml.safe_load(open('contracts/openapi.yaml'))))"],
    { cwd: root, encoding: 'utf8' },
  ),
);
const validator = new Ajv({ unknownFormats: 'ignore', logger: false, schemaId: 'auto', allErrors: true });
validator.addSchema(spec, 'api');
const statuses: Record<string, number[]> = {};
const errors = new Set<string>();
const operations = Object.keys(spec.paths).sort((a, b) =>
  a.includes('{') === b.includes('{') ? 0 : a.includes('{') ? 1 : -1,
);
for (const path of operations)
  for (const op of Object.values(spec.paths[path]) as any[]) statuses[op.operationId] = [];
export function verify(method: string, path: string, status: number, data: unknown, body?: object) {
  const route = operations.find((x) =>
    new RegExp('^' + x.replace(/\{\w+\}/g, '[^/]+') + '$').test(path.split('?')[0]!),
  )!;
  const op = spec.paths[route][method.toLowerCase()];
  const key = op.operationId;
  if (!statuses[key]!.includes(status)) statuses[key]!.push(status);
  const result = op.responses[status];
  if (!result) {
    errors.add(key + ' missing status ' + status);
    return;
  }
  function check(schema: any, value: unknown, side: string) {
    if (!schema) return;
    const test = validator.compile(
      JSON.parse(JSON.stringify(schema).replaceAll('"#/components/', '"api#/components/')),
    );
    if (!test(value))
      for (const issue of test.errors ?? [])
        errors.add([key, side, issue.dataPath, issue.keyword, issue.message].join(' '));
  }
  check(
    status >= 400 ? { $ref: '#/components/schemas/Error' } : result.content?.['application/json']?.schema,
    data,
    'response',
  );
  if (status < 300 && body) check(op.requestBody?.content?.['application/json']?.schema, body, 'request');
}
export function finish() {
  mkdirSync(root+'tmp',{recursive:true});
  writeFileSync(root + 'tmp/contract-status.json', JSON.stringify({ statuses, errors: [...errors] }));
  if (errors.size) throw Error([...errors].slice(0, 20).join('\n'));
}

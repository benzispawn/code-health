const measuredNumber = {
  oneOf: [
    {
      type: 'object',
      required: ['status', 'value'],
      additionalProperties: false,
      properties: {
        status: { const: 'measured' },
        value: { type: 'number' },
      },
    },
    {
      type: 'object',
      required: ['status', 'reason'],
      additionalProperties: false,
      properties: {
        status: { const: 'unknown' },
        reason: {
          enum: ['input-missing', 'unsupported-language', 'parse-error'],
        },
      },
    },
    {
      type: 'object',
      required: ['status'],
      additionalProperties: false,
      properties: { status: { const: 'not-applicable' } },
    },
  ],
} as const;

const measuredRecord = {
  type: 'object',
  additionalProperties: measuredNumber,
} as const;

export const REPORT_V1_JSON_SCHEMA = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  $id: 'https://github.com/benzispawn/code-health/schemas/report-v1.json',
  title: 'code-health report v1',
  type: 'object',
  required: [
    'schemaVersion',
    'engine',
    'subject',
    'inputs',
    'completeness',
    'summary',
    'metrics',
    'findings',
    'run',
  ],
  additionalProperties: false,
  properties: {
    schemaVersion: { const: '1.0.0' },
    engine: {
      type: 'object',
      required: ['name', 'version'],
      additionalProperties: false,
      properties: {
        name: { const: 'code-health' },
        version: { type: 'string' },
      },
    },
    subject: {
      type: 'object',
      required: ['project'],
      additionalProperties: false,
      properties: {
        project: { type: 'string' },
        commit: { type: 'string', pattern: '^[0-9a-f]{40,64}$' },
      },
    },
    inputs: {
      type: 'object',
      required: ['configHash', 'adapters', 'graphSource'],
      additionalProperties: false,
      properties: {
        configHash: { type: 'string', pattern: '^[0-9a-f]{64}$' },
        adapters: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'version'],
            additionalProperties: false,
            properties: { id: { type: 'string' }, version: { type: 'string' } },
          },
        },
        graphSource: { enum: ['internal', 'repo-graph'] },
      },
    },
    completeness: measuredRecord,
    summary: measuredRecord,
    metrics: {
      type: 'array',
      items: {
        type: 'object',
        required: ['metricId', 'formulaVersion', 'scope', 'result'],
        additionalProperties: false,
        properties: {
          metricId: { type: 'string' },
          formulaVersion: { type: 'string' },
          scope: { enum: ['file', 'project'] },
          path: { type: 'string' },
          result: measuredNumber,
        },
      },
    },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'ruleId',
          'ruleVersion',
          'level',
          'location',
          'fingerprint',
          'message',
          'evidence',
        ],
        additionalProperties: false,
        properties: {
          ruleId: { type: 'string', pattern: '^CH-[A-Z]+-[0-9]{3}$' },
          ruleVersion: { type: 'string' },
          level: { enum: ['note', 'warning', 'error'] },
          location: {
            type: 'object',
            required: ['path'],
            additionalProperties: false,
            properties: {
              path: { type: 'string' },
              startLine: { type: 'integer', minimum: 1 },
              endLine: { type: 'integer', minimum: 1 },
            },
          },
          fingerprint: { type: 'string', pattern: '^[0-9a-f]{64}$' },
          message: { type: 'string' },
          evidence: {
            type: 'object',
            additionalProperties: false,
            properties: {
              metricId: { type: 'string' },
              value: { oneOf: [{ type: 'number' }, { type: 'string' }] },
              threshold: { oneOf: [{ type: 'number' }, { type: 'string' }] },
              related: { type: 'array', items: { type: 'string' } },
            },
          },
        },
      },
    },
    run: {
      type: 'object',
      required: ['generatedAt'],
      additionalProperties: false,
      properties: { generatedAt: { type: 'string' } },
    },
  },
} as const;

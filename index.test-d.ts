import { expectTypeOf, test } from 'vitest';
import type { WebMCP as ImportedWebMCP } from './index.js';

test('exposes WebMCP as both an ambient and exported namespace', () => {
    expectTypeOf<Document['modelContext']>().toEqualTypeOf<WebMCP.ModelContext | undefined>();
    expectTypeOf<Window['toolManager']>().toEqualTypeOf<WebMCP.ToolManager | undefined>();
    expectTypeOf<ImportedWebMCP.ModelContext>().toEqualTypeOf<WebMCP.ModelContext>();
    expectTypeOf<ImportedWebMCP.ToolManager>().toEqualTypeOf<WebMCP.ToolManager>();
});

test('infers an inline object schema', () => {
    void window.toolManager?.registerTool({
        name: 'search',
        naturalLanguageProperties: {
            description: 'Searches the page.',
            inputSchema: {
                type: 'object',
                properties: {
                    query: { type: 'string' },
                    limit: { type: 'integer' },
                    tags: { type: 'array', items: { type: 'string' } },
                    filters: {
                        type: 'object',
                        properties: { exact: { type: 'boolean' } },
                        required: ['exact'],
                    },
                    mode: { enum: ['fast', 'full'] },
                    version: { const: 1 },
                    nothing: { type: 'null' },
                },
                required: ['query', 'tags'],
            },
            outputSchema: {},
        },
        execute: (input, options) => {
            expectTypeOf(input).toEqualTypeOf<{
                query: string;
                limit?: number;
                tags: string[];
                filters?: { exact: boolean };
                mode?: 'fast' | 'full';
                version?: 1;
                nothing?: null;
            }>();
            expectTypeOf(options.signal).toEqualTypeOf<AbortSignal>();
        },
    });
});

test('infers a top-level array schema', () => {
    void window.toolManager?.registerTool({
        name: 'sum',
        naturalLanguageProperties: {
            description: 'Sums an array.',
            inputSchema: { type: 'array', items: { type: 'number' } },
            outputSchema: {},
        },
        execute: (input) => expectTypeOf(input).toEqualTypeOf<number[]>(),
    });
});

interface InterfaceProperties {
    query: { type: 'string' };
}

interface RuntimeSchema {
    properties: InterfaceProperties;
    required: readonly ['query'] | readonly [];
}

declare const runtimeSchema: RuntimeSchema;

test('leaves fields optional when runtime required tuples differ', () => {
    void window.toolManager?.registerTool({
        name: 'runtime-required',
        naturalLanguageProperties: {
            description: 'Does not merge alternative required tuples.',
            inputSchema: runtimeSchema,
            outputSchema: {},
        },
        execute: (input) => expectTypeOf(input).toEqualTypeOf<{ query?: string }>(),
    });
});

declare const runtimeRequiredKey: 'query' | 'limit';

test('leaves fields optional when a required key is selected at runtime', () => {
    void window.toolManager?.registerTool({
        name: 'runtime-required-key',
        naturalLanguageProperties: {
            description: 'Does not require every possible runtime key.',
            inputSchema: {
                type: 'object',
                properties: {
                    query: { type: 'string' },
                    limit: { type: 'integer' },
                },
                required: [runtimeRequiredKey],
            },
            outputSchema: {},
        },
        execute: (input) => expectTypeOf(input).toEqualTypeOf<{ query?: string; limit?: number }>(),
    });
});

declare const widenedSchema: object;
declare const prebuiltTool: WebMCP.ToolManagerTool;

test('keeps the fallback for widened schemas and prebuilt tools', () => {
    const tool = {
        name: 'prebuilt',
        naturalLanguageProperties: {
            description: 'Keeps the ToolManagerTool contract.',
            inputSchema: widenedSchema,
            outputSchema: widenedSchema,
        },
        execute: (input) => {
            expectTypeOf(input).toEqualTypeOf<Record<string, unknown>>();
            return 'anything';
        },
    } satisfies WebMCP.ToolManagerTool;

    void window.toolManager?.registerTool(tool);
    void window.toolManager?.registerTool(prebuiltTool);
    void window.toolManager?.registerTool({
        name: 'widened',
        naturalLanguageProperties: {
            description: 'Does not infer from widened schemas.',
            inputSchema: widenedSchema,
            outputSchema: widenedSchema,
        },
        execute: (input) => {
            expectTypeOf(input).toEqualTypeOf<Record<string, unknown>>();
            return 'anything';
        },
    });
});

type SearchSchema = {
    type: 'object';
    properties: { query: { type: 'string' } };
    required: ['query'];
};

type SearchResultsSchema = {
    type: 'array';
    items: { type: 'string' };
};

test('exposes a named inferred tool type', () => {
    expectTypeOf<WebMCP.ToolManagerToolFromSchema<SearchSchema>['execute']>()
        .parameter(0)
        .toEqualTypeOf<{ query: string }>();
    expectTypeOf<WebMCP.ToolManagerToolFromSchema<SearchSchema, SearchResultsSchema>['execute']>()
        .returns
        .toEqualTypeOf<WebMCP.MaybePromise<string[]>>();
});

test('uses an object fallback for a null schema', () => {
    void window.toolManager?.registerTool({
        name: 'null-schema',
        naturalLanguageProperties: {
            description: 'Falls back to an object input.',
            inputSchema: { type: 'null' },
            outputSchema: {},
        },
        execute: (input) => expectTypeOf(input).toEqualTypeOf<Record<string, unknown>>(),
    });
});

test('accepts a tool without natural language properties', () => {
    void window.toolManager?.registerTool({
        name: 'internal',
        execute: (input) => {
            expectTypeOf(input).toEqualTypeOf<Record<string, unknown>>();
            return 'anything';
        },
    });

    expectTypeOf<WebMCP.ToolManagerTool>().toEqualTypeOf<{
        name: string;
        naturalLanguageProperties?: WebMCP.NaturalLanguageProperties;
        execute: WebMCP.ToolExecuteCallback;
    }>();
});

test('requires a description and both schemas in natural language properties', () => {
    expectTypeOf<WebMCP.NaturalLanguageProperties>().toEqualTypeOf<{
        title?: string;
        description: string;
        inputSchema: object;
        outputSchema: object;
        annotations?: WebMCP.ToolAnnotations;
    }>();

    void window.toolManager?.registerTool({
        name: 'missing-input-schema',
        // @ts-expect-error inputSchema is required.
        naturalLanguageProperties: {
            description: 'Has no input schema.',
            outputSchema: { type: 'object' },
        },
        execute: () => ({}),
    });

    void window.toolManager?.registerTool({
        name: 'missing-output-schema',
        // @ts-expect-error outputSchema is required.
        naturalLanguageProperties: {
            description: 'Has no output schema.',
            inputSchema: { type: 'object' },
        },
        execute: () => {},
    });

    void window.toolManager?.registerTool({
        name: 'missing-description',
        // @ts-expect-error description is required.
        naturalLanguageProperties: {
            inputSchema: { type: 'object' },
            outputSchema: { type: 'object' },
        },
        execute: () => ({}),
    });

    void window.toolManager?.registerTool({
        name: 'top-level-description',
        // @ts-expect-error description belongs in naturalLanguageProperties.
        description: 'Not a ToolManagerTool member.',
        execute: () => {},
    });
});

test('rejects a callback that disagrees with its schema', () => {
    void window.toolManager?.registerTool({
        name: 'mismatch',
        naturalLanguageProperties: {
            description: 'Must match its schema.',
            inputSchema: {
                type: 'object',
                properties: { query: { type: 'string' } },
                required: ['query'],
            },
            outputSchema: {},
        },
        // @ts-expect-error query is a string in inputSchema.
        execute: (input: { query: number }) => input.query,
    });
});

test('supports tool annotations', () => {
    void window.toolManager?.registerTool({
        name: 'annotated-tool',
        naturalLanguageProperties: {
            description: 'Defines all tool annotations.',
            inputSchema: {},
            outputSchema: {},
            annotations: {
                readOnlyHint: true,
                untrustedContentHint: false,
                consequentialHint: false,
                debugging: false,
            },
        },
        execute: () => {},
    });

    expectTypeOf<WebMCP.ToolAnnotations>().toEqualTypeOf<{
        readOnlyHint?: boolean;
        untrustedContentHint?: boolean;
        consequentialHint?: boolean;
        debugging?: boolean;
    }>();
    expectTypeOf<WebMCP.Tool['annotations']>().toEqualTypeOf<WebMCP.ToolAnnotations | null>();
});

test('infers execute output from an output schema', () => {
    void window.toolManager?.registerTool({
        name: 'output-only',
        naturalLanguageProperties: {
            description: 'Infers the return type from the output schema.',
            inputSchema: {},
            outputSchema: {
                type: 'object',
                properties: {
                    total: { type: 'number' },
                    currency: { enum: ['EUR', 'USD'] },
                },
                required: ['total'],
            },
        },
        execute: (input) => {
            expectTypeOf(input).toEqualTypeOf<Record<string, unknown>>();
            return { total: 42, currency: 'EUR' };
        },
    });

    void window.toolManager?.registerTool({
        name: 'input-and-output',
        naturalLanguageProperties: {
            description: 'Infers both input and output.',
            inputSchema: {
                type: 'object',
                properties: { query: { type: 'string' } },
                required: ['query'],
            },
            outputSchema: {
                type: 'object',
                properties: { results: { type: 'array', items: { type: 'string' } } },
            },
        },
        execute: (input) => {
            expectTypeOf(input).toEqualTypeOf<{ query: string }>();
            return { results: [input.query] };
        },
    });

    void window.toolManager?.registerTool({
        name: 'async-output',
        naturalLanguageProperties: {
            description: 'Accepts an async execute callback.',
            inputSchema: {},
            outputSchema: { type: 'array', items: { type: 'string' } },
        },
        execute: async () => ['a', 'b'],
    });

    expectTypeOf<WebMCP.Tool['outputSchema']>().toEqualTypeOf<object | null>();
});

test('rejects an invalid output schema or a return value that disagrees with it', () => {
    void window.toolManager?.registerTool({
        name: 'invalid-output-schema',
        naturalLanguageProperties: {
            description: 'Output schema must be an object.',
            inputSchema: {},
            // @ts-expect-error outputSchema must be an object.
            outputSchema: '',
        },
        execute: () => {},
    });

    void window.toolManager?.registerTool({
        name: 'output-mismatch',
        naturalLanguageProperties: {
            description: 'Must return a value matching its output schema.',
            inputSchema: {},
            outputSchema: {
                type: 'object',
                properties: { total: { type: 'number' } },
                required: ['total'],
            },
        },
        // @ts-expect-error total is a number in outputSchema.
        execute: () => ({ total: 'many' }),
    });

    void window.toolManager?.registerTool({
        name: 'output-missing',
        naturalLanguageProperties: {
            description: 'Must return the required output properties.',
            inputSchema: {
                type: 'object',
                properties: { query: { type: 'string' } },
            },
            outputSchema: {
                type: 'object',
                properties: { total: { type: 'number' } },
                required: ['total'],
            },
        },
        // @ts-expect-error total is required in outputSchema.
        execute: async () => ({}),
    });
});

test('supports registration options', () => {
    void window.toolManager?.registerTool(prebuiltTool, {
        exposedTo: ['https://example.com'],
        signal: new AbortController().signal,
    });

    expectTypeOf<WebMCP.ToolManagerRegisterToolOptions>().toEqualTypeOf<{
        exposedTo?: string[];
        signal?: AbortSignal;
    }>();
});

test('supports waitForToolsUntil', () => {
    if (window.toolManager) {
        const toolRegistered = window.toolManager.registerTool({
            name: 'async-tool',
            execute: async () => 'ok',
        });

        expectTypeOf(window.toolManager.waitForToolsUntil(toolRegistered)).toEqualTypeOf<void>();
        window.toolManager.waitForToolsUntil(Promise.resolve(42));

        // @ts-expect-error promise is required.
        window.toolManager.waitForToolsUntil();
        // @ts-expect-error promise must be a Promise.
        window.toolManager.waitForToolsUntil('invalid');
    }
});

declare const tool: WebMCP.Tool;

test('exposes discovered tools as read-only Tool objects', async () => {
    if (document.modelContext) {
        const tools = await document.modelContext.getTools();
        expectTypeOf(tools).toEqualTypeOf<WebMCP.Tool[]>();
    }

    expectTypeOf(tool.name).toEqualTypeOf<string>();
    expectTypeOf(tool.title).toEqualTypeOf<string>();
    expectTypeOf(tool.description).toEqualTypeOf<string>();
    expectTypeOf(tool.inputSchema).toEqualTypeOf<object | null>();
    expectTypeOf(tool.outputSchema).toEqualTypeOf<object | null>();
    expectTypeOf(tool.source).toEqualTypeOf<WindowProxy | null>();
    expectTypeOf(tool.origin).toEqualTypeOf<string>();
    expectTypeOf(tool.annotations).toEqualTypeOf<WebMCP.ToolAnnotations | null>();

    // @ts-expect-error Tool attributes are read-only.
    tool.name = 'renamed';
    // Kept for compatibility with Chrome versions before 160.
    expectTypeOf(tool.window).toEqualTypeOf<Window | undefined>();

    expectTypeOf<WebMCP.RegisteredTool>().toEqualTypeOf<WebMCP.Tool>();
});

test('supports Tool.execute', async () => {
    const controller = new AbortController();

    const result = await tool.execute();
    expectTypeOf(result).toEqualTypeOf<string>();

    await tool.execute({ query: 'test' });
    await tool.execute([1, 2, 3]);
    await tool.execute({}, { signal: controller.signal });

    // @ts-expect-error inputObject must be an object.
    await tool.execute('invalid');
    // @ts-expect-error inputObject must be an object.
    await tool.execute(123);
    // @ts-expect-error signal must be an AbortSignal.
    await tool.execute({}, { signal: controller });

    expectTypeOf<WebMCP.ToolExecuteOptions>().toEqualTypeOf<{
        signal?: AbortSignal;
    }>();
});

test('supports the toolactivated and toolcancel events on ToolManager', () => {
    window.toolManager?.addEventListener('toolactivated', (event) => {
        expectTypeOf(event).toEqualTypeOf<ToolActivatedEvent>();
        expectTypeOf(event.toolName).toEqualTypeOf<string>();
    });

    window.toolManager?.addEventListener('toolcancel', (event) => {
        expectTypeOf(event).toEqualTypeOf<ToolCancelEvent>();
        expectTypeOf(event.toolName).toEqualTypeOf<string>();
    });

    if (window.toolManager) {
        window.toolManager.ontoolactivated = (event) => {
            expectTypeOf(event).toEqualTypeOf<ToolActivatedEvent>();
        };
        window.toolManager.ontoolcancel = (event) => {
            expectTypeOf(event).toEqualTypeOf<ToolCancelEvent>();
        };
        window.toolManager.ontoolactivated = null;
        window.toolManager.ontoolcancel = null;

        // @ts-expect-error toolchange is dispatched at ModelContext, not ToolManager.
        window.toolManager.ontoolchange = null;
    }

    expectTypeOf(new ToolActivatedEvent('toolactivated')).toEqualTypeOf<ToolActivatedEvent>();
    expectTypeOf(new ToolActivatedEvent('toolactivated', { toolName: 'search', bubbles: true }))
        .toEqualTypeOf<ToolActivatedEvent>();
    expectTypeOf(new ToolCancelEvent('toolcancel', { toolName: 'search' })).toEqualTypeOf<ToolCancelEvent>();

    expectTypeOf<ToolActivatedEvent>().toExtend<Event>();
    expectTypeOf<ToolCancelEvent>().toExtend<Event>();
    expectTypeOf<WebMCP.ToolActivatedEvent>().toEqualTypeOf<ToolActivatedEvent>();
    expectTypeOf<WebMCP.ToolCancelEvent>().toEqualTypeOf<ToolCancelEvent>();
    expectTypeOf<WebMCP.ToolActivatedEventInit>().toEqualTypeOf<ToolActivatedEventInit>();
    expectTypeOf<WebMCP.ToolCancelEventInit>().toEqualTypeOf<ToolCancelEventInit>();
    expectTypeOf<ToolActivatedEventInit['toolName']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<ToolCancelEventInit['toolName']>().toEqualTypeOf<string | undefined>();
});

test('supports the toolchange event on ModelContext', () => {
    document.modelContext?.addEventListener('toolchange', (event) => {
        expectTypeOf(event).toEqualTypeOf<Event>();
    });

    if (document.modelContext) {
        document.modelContext.ontoolchange = (event) => {
            expectTypeOf(event).toEqualTypeOf<Event>();
        };
        document.modelContext.ontoolchange = null;
    }
});

declare const deprecatedTool: WebMCP.ModelContextTool;

test('keeps the deprecated ModelContext members optional', async () => {
    // Kept for browsers that do not ship window.toolManager and Tool.execute() yet.
    expectTypeOf<{}>().toExtend<Pick<
        WebMCP.ModelContext,
        'registerTool' | 'waitForToolsUntil' | 'executeTool' | 'ontoolactivated' | 'ontoolcancel'
    >>();

    const context = document.modelContext;
    if (context) {
        void context.registerTool?.({
            name: 'deprecated',
            description: 'Registered on ModelContext.',
            inputSchema: {
                type: 'object',
                properties: { query: { type: 'string' } },
                required: ['query'],
            },
            execute: (input) => expectTypeOf(input).toEqualTypeOf<{ query: string }>(),
        });
        void context.registerTool?.(deprecatedTool, { exposedTo: ['https://example.com'] });
        context.waitForToolsUntil?.(Promise.resolve());

        const result = await context.executeTool?.(tool, {}, { signal: new AbortController().signal });
        expectTypeOf(result).toEqualTypeOf<string | undefined>();

        context.addEventListener('toolactivated', (event) => {
            expectTypeOf(event).toEqualTypeOf<ToolActivatedEvent>();
        });
        context.ontoolcancel = (event) => {
            expectTypeOf(event).toEqualTypeOf<ToolCancelEvent>();
        };
    }

    expectTypeOf<WebMCP.ModelContextRegisterToolOptions>().toEqualTypeOf<WebMCP.ToolManagerRegisterToolOptions>();
    expectTypeOf<WebMCP.ModelContextExecuteToolOptions>().toEqualTypeOf<WebMCP.ToolExecuteOptions>();
});

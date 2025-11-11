# context-trace

**Automatic Function Call History Tracker for Debugging**

A Node.js module that automatically records every function call in your project (without manually adding logs), showing call order, arguments, and execution time in a tree-style visualization.

## Problem

When debugging, developers often add `console.log()` or `debugger` everywhere to trace what functions were called and in what order. This is tedious and clutters the codebase.

## Solution

`context-trace` automatically wraps your functions using JavaScript Proxies, tracking:
- ✅ Every function call
- ✅ Call order and hierarchy
- ✅ Function arguments
- ✅ Return values
- ✅ Execution time
- ✅ Errors

All without modifying your original code!

## Installation

```bash
npm install context-trace
```

## Quick Start

### Method 1: Programmatic Usage

```javascript
import { traceModule, getReporter } from 'context-trace';

// Your module
const myModule = {
  add(a, b) {
    return a + b;
  },
  calculate(x, y) {
    return this.add(x, y) * 2;
  }
};

// Wrap it to trace all calls
const traced = traceModule(myModule, 'math');

// Use normally - calls are automatically tracked
const result = traced.calculate(5, 3);

// Print the trace
const reporter = getReporter();
reporter.printTree();

// Export to JSON
await reporter.exportJSON('trace.json');
```

### Method 2: CLI Usage

Trace any Node.js script. The script should use the `context-trace` API to wrap functions:

```bash
# Basic usage
npm run trace examples/app.js

# Export to JSON
npm run trace examples/app.js --json

# Custom output file
npm run trace examples/app.js -o my-trace.json

# Use treeify format
npm run trace examples/app.js --treeify
```

Or use the binary directly:

```bash
npx context-trace examples/app.js
```

**Note:** The CLI automatically enables tracing, but your script still needs to use `traceModule()` or `traceFunction()` to wrap the functions you want to track. For automatic tracing of all functions, consider using the programmatic API or wrapping your modules at the entry point.

## Features

### 1. Automatic Function Wrapping

Wrap entire modules or individual functions:

```javascript
import { traceModule, traceFunction } from 'context-trace';

// Wrap a module
const traced = traceModule(myModule, 'myModule');

// Wrap a single function
const tracedFn = traceFunction(myFunction, 'myFunction');
```

### 2. Visual Tree Output

See your function calls in a beautiful tree format:

```
📊 Function Call Trace
════════════════════════════════════════════════════════════

Total calls: 5
Timestamp: 2024-01-15T10:30:00.000Z

math.calculate("add", 5, 3) 0.15ms → 8
  math.add(5, 3) 0.05ms → 8
math.calculate("multiply", 4, 7) 0.12ms → 28
  math.multiply(4, 7) 0.04ms → 28
```

### 3. JSON Export

Export traces to JSON for analysis or integration:

```javascript
await reporter.exportJSON('trace.json');
```

The JSON includes:
- Function names and arguments
- Execution times
- Return values
- Error messages
- Complete call hierarchy

### 4. Async Support

Automatically tracks async functions and promises:

```javascript
async function fetchData() {
  await delay(100);
  return { data: 'result' };
}

const traced = traceFunction(fetchData, 'fetchData');
await traced(); // Automatically tracked!
```

## API Reference

### `traceModule(module, moduleName?)`

Wraps all functions in a module for tracing.

**Parameters:**
- `module` (object): The module/object to wrap
- `moduleName` (string, optional): Name for the module in traces

**Returns:** Wrapped module with all functions traced

### `traceFunction(fn, functionName?)`

Wraps a single function for tracing.

**Parameters:**
- `fn` (function): The function to wrap
- `functionName` (string, optional): Name for the function in traces

**Returns:** Wrapped function

### `getTracer()`

Gets the default tracer instance.

**Returns:** `Tracer` instance

### `getReporter()`

Gets a reporter for the default tracer.

**Returns:** `Reporter` instance

### `Reporter.printTree(useTreeify?)`

Prints the call tree to console.

**Parameters:**
- `useTreeify` (boolean, optional): Use treeify format (default: false)

### `Reporter.exportJSON(filename?)`

Exports the trace to a JSON file.

**Parameters:**
- `filename` (string, optional): Output filename (default: 'trace.json')

**Returns:** Promise that resolves when export is complete

## Examples

See the `examples/` directory for complete examples:

- `examples/test.js` - Basic usage example
- `examples/app.js` - CLI tracing example

Run examples:

```bash
# Run test example
npm test

# Trace app.js with CLI
npm run trace examples/app.js
```

## How It Works

1. **Proxy Wrapping**: Uses JavaScript Proxies to intercept function calls
2. **Call Stack Tracking**: Maintains a call stack to build the tree structure
3. **Performance Timing**: Uses `performance.now()` for accurate timing
4. **Promise Handling**: Automatically handles async functions and promises

## Limitations

- Only works with functions (not methods called with `.call()` or `.apply()` in unusual ways)
- Circular references in return values are handled gracefully
- Large objects in arguments/return values are truncated in display (full data in JSON)

## Contributing

Contributions welcome! Please open an issue or pull request.

## License

MIT

## Author

Created to solve the problem of manual debugging with console.log() everywhere.


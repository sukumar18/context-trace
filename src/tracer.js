/**
 * Core tracer module that wraps functions using Proxies
 * to automatically track all function calls
 */

class CallNode {
  constructor(functionName, args, startTime) {
    this.functionName = functionName;
    this.args = args;
    this.startTime = startTime;
    this.endTime = null;
    this.duration = null;
    this.returnValue = undefined;
    this.error = null;
    this.children = [];
    this.parent = null;
  }

  finish(returnValue, error) {
    this.endTime = performance.now();
    this.duration = this.endTime - this.startTime;
    this.returnValue = returnValue;
    this.error = error;
  }
}

class Tracer {
  constructor() {
    this.callStack = [];
    this.rootCalls = [];
    this.callCount = 0;
    this.enabled = true;
  }

  /**
   * Wrap a function to track its calls
   */
  wrapFunction(fn, functionName, moduleName = '') {
    if (!this.enabled || typeof fn !== 'function') {
      return fn;
    }

    const tracer = this;
    const fullName = moduleName ? `${moduleName}.${functionName}` : functionName;

    return new Proxy(fn, {
      apply(target, thisArg, argumentsList) {
        const startTime = performance.now();
        const node = new CallNode(fullName, [...argumentsList], startTime);
        
        // Add to call stack
        if (tracer.callStack.length > 0) {
          const parent = tracer.callStack[tracer.callStack.length - 1];
          parent.children.push(node);
          node.parent = parent;
        } else {
          tracer.rootCalls.push(node);
        }

        tracer.callStack.push(node);
        tracer.callCount++;

        try {
          const result = target.apply(thisArg, argumentsList);
          
          // Handle promises
          if (result instanceof Promise) {
            return result
              .then(value => {
                tracer.callStack.pop();
                node.finish(value, null);
                return value;
              })
              .catch(error => {
                tracer.callStack.pop();
                node.finish(undefined, error.message);
                throw error;
              });
          }
          
          // Synchronous function
          tracer.callStack.pop();
          node.finish(result, null);
          return result;
        } catch (error) {
          tracer.callStack.pop();
          node.finish(undefined, error.message);
          throw error;
        }
      }
    });
  }

  /**
   * Wrap all functions in an object/module
   */
  wrapModule(module, moduleName = 'module') {
    if (!this.enabled) {
      return module;
    }

    const wrapped = {};
    const tracer = this;

    for (const [key, value] of Object.entries(module)) {
      if (typeof value === 'function') {
        wrapped[key] = tracer.wrapFunction(value, key, moduleName);
      } else if (value && typeof value === 'object' && !Array.isArray(value)) {
        // Recursively wrap nested objects
        wrapped[key] = tracer.wrapModule(value, `${moduleName}.${key}`);
      } else {
        wrapped[key] = value;
      }
    }

    // Preserve prototype chain
    Object.setPrototypeOf(wrapped, Object.getPrototypeOf(module));

    return wrapped;
  }

  /**
   * Wrap require/import to automatically trace modules
   */
  wrapRequire(originalRequire) {
    const tracer = this;
    return function(id) {
      const module = originalRequire(id);
      return tracer.wrapModule(module, id);
    };
  }

  /**
   * Get the call tree
   */
  getCallTree() {
    return {
      rootCalls: this.rootCalls,
      totalCalls: this.callCount,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Clear all recorded calls
   */
  clear() {
    this.callStack = [];
    this.rootCalls = [];
    this.callCount = 0;
  }

  /**
   * Enable/disable tracing
   */
  setEnabled(enabled) {
    this.enabled = enabled;
  }
}

// Singleton instance
let globalTracer = null;

export function getTracer() {
  if (!globalTracer) {
    globalTracer = new Tracer();
  }
  return globalTracer;
}

export function createTracer() {
  return new Tracer();
}

export { Tracer, CallNode };


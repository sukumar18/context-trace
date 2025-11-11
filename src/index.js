/**
 * Main entry point for context-trace
 */

import { getTracer, createTracer } from './tracer.js';
import { Reporter } from './reporter.js';

export { getTracer, createTracer, Tracer, CallNode } from './tracer.js';
export { Reporter } from './reporter.js';

/**
 * Convenience function to wrap a module
 */
export function traceModule(module, moduleName) {
  const tracer = getTracer();
  return tracer.wrapModule(module, moduleName);
}

/**
 * Convenience function to wrap a function
 */
export function traceFunction(fn, functionName) {
  const tracer = getTracer();
  return tracer.wrapFunction(fn, functionName);
}

/**
 * Get the default tracer instance
 */
export function getDefaultTracer() {
  return getTracer();
}

/**
 * Get a reporter for the default tracer
 */
export function getReporter() {
  return new Reporter(getTracer());
}

/**
 * Quick setup: wrap require to auto-trace all modules
 * Note: For ES modules, you'll need to manually wrap modules or use a loader
 */
export function enableAutoTrace() {
  const tracer = getTracer();
  
  // For CommonJS (if running in Node with require)
  if (typeof require !== 'undefined') {
    try {
      const Module = require('module');
      const originalRequire = Module.prototype.require;
      
      Module.prototype.require = function(id) {
        const module = originalRequire.apply(this, arguments);
        return tracer.wrapModule(module, id);
      };
    } catch (e) {
      // ES modules don't have require - silently fail
    }
  }
}

export default {
  getTracer,
  createTracer,
  traceModule,
  traceFunction,
  getReporter,
  enableAutoTrace
};


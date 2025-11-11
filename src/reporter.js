/**
 * Reporter module for exporting trace data
 * Supports JSON export and visual tree display
 * Works in both Node.js and browser environments
 */

// Detect environment
const isBrowser = typeof window !== 'undefined';
const isNode = typeof process !== 'undefined' && process.versions && process.versions.node;

// Browser-safe chalk replacement
const browserChalk = {
  bold: (str) => str,
  cyan: (str) => str,
  yellow: (str) => str,
  red: (str) => str,
  gray: (str) => str,
  green: (str) => str,
};

// Lazy load Node.js modules
let treeify, chalk;
let treeifyLoaded = false;
let chalkLoaded = false;

async function loadNodeModules() {
  if (isBrowser || treeifyLoaded) return;
  
  try {
    if (!treeify) {
      const treeifyModule = await import('treeify');
      treeify = treeifyModule.default || treeifyModule;
      treeifyLoaded = true;
    }
    if (!chalk) {
      const chalkModule = await import('chalk');
      chalk = chalkModule.default || chalkModule;
      chalkLoaded = true;
    }
  } catch (e) {
    // Fallback if modules not available
  }
}

function getChalk() {
  if (isBrowser) return browserChalk;
  return chalk || browserChalk;
}

export class Reporter {
  constructor(tracer) {
    this.tracer = tracer;
  }

  /**
   * Format a call node for display
   */
  formatNode(node, depth = 0) {
    const chalk = getChalk();
    const indent = '  '.repeat(depth);
    const name = chalk.cyan(node.functionName);
    
    // Handle null duration (function still executing or not finished)
    const duration = node.duration !== null && node.duration !== undefined
      ? chalk.yellow(`${node.duration.toFixed(2)}ms`)
      : chalk.gray('(running...)');
    
    const args = this.formatArgs(node.args);
    
    let status = '';
    if (node.error) {
      status = chalk.red(` [ERROR: ${node.error}]`);
    } else if (node.returnValue !== undefined) {
      status = chalk.gray(` → ${this.formatValue(node.returnValue)}`);
    } else if (node.duration === null || node.duration === undefined) {
      status = chalk.gray(' [in progress]');
    }

    return `${indent}${name}(${args}) ${duration}${status}`;
  }

  /**
   * Format function arguments
   */
  formatArgs(args) {
    if (!args || args.length === 0) {
      return '';
    }
    return args.map(arg => this.formatValue(arg)).join(', ');
  }

  /**
   * Format a value for display (truncate if too long)
   */
  formatValue(value, maxLength = 50) {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    
    const type = typeof value;
    
    if (type === 'string') {
      return value.length > maxLength 
        ? `"${value.substring(0, maxLength)}..."`
        : `"${value}"`;
    }
    
    if (type === 'object') {
      if (Array.isArray(value)) {
        return `[${value.length} items]`;
      }
      const str = JSON.stringify(value);
      return str.length > maxLength 
        ? `${str.substring(0, maxLength)}...`
        : str;
    }
    
    return String(value);
  }

  /**
   * Generate visual tree representation
   */
  generateTree() {
    const chalk = getChalk();
    const tree = this.tracer.getCallTree();
    let output = chalk.bold('\n📊 Function Call Trace\n');
    output += chalk.gray('═'.repeat(60) + '\n\n');

    if (tree.rootCalls.length === 0) {
      output += chalk.yellow('No function calls recorded.\n');
      return output;
    }

    output += chalk.gray(`Total calls: ${tree.totalCalls}\n`);
    output += chalk.gray(`Timestamp: ${tree.timestamp}\n\n`);

    // Build tree structure
    const buildTree = (node) => {
      const lines = [];
      lines.push(this.formatNode(node));
      
      for (const child of node.children) {
        const childLines = buildTree(child);
        lines.push(...childLines);
      }
      
      return lines;
    };

    for (const rootCall of tree.rootCalls) {
      const lines = buildTree(rootCall);
      output += lines.join('\n') + '\n\n';
    }

    return output;
  }

  /**
   * Generate treeify-style tree
   */
  async generateTreeifyTree() {
    if (isBrowser) {
      return this.generateTree(); // Fallback to regular tree in browser
    }
    
    await loadNodeModules();
    
    if (!treeify) {
      return this.generateTree(); // Fallback to regular tree
    }
    
    const tree = this.tracer.getCallTree();
    
    const buildTreeifyNode = (node) => {
      const duration = `${node.duration.toFixed(2)}ms`;
      const args = this.formatArgs(node.args);
      const label = `${node.functionName}(${args}) - ${duration}`;
      
      if (node.children.length === 0) {
        return label;
      }
      
      const obj = {};
      for (const child of node.children) {
        const childResult = buildTreeifyNode(child);
        if (typeof childResult === 'string') {
          obj[child.functionName] = childResult;
        } else {
          Object.assign(obj, childResult);
        }
      }
      return { [label]: obj };
    };

    const treeObj = {};
    for (const rootCall of tree.rootCalls) {
      const result = buildTreeifyNode(rootCall);
      if (typeof result === 'string') {
        treeObj[rootCall.functionName] = result;
      } else {
        Object.assign(treeObj, result);
      }
    }

    return treeify.asTree(treeObj, false, false);
  }

  /**
   * Export to JSON
   * In browser: downloads file or returns JSON string
   * In Node.js: writes to file
   */
  async exportJSON(filename = 'trace.json') {
    const tree = this.tracer.getCallTree();
    
    // Convert to serializable format
    const serializeNode = (node) => ({
      functionName: node.functionName,
      args: node.args,
      duration: node.duration,
      startTime: node.startTime,
      endTime: node.endTime,
      returnValue: this.serializeValue(node.returnValue),
      error: node.error,
      children: node.children.map(child => serializeNode(child))
    });

    const serialized = {
      timestamp: tree.timestamp,
      totalCalls: tree.totalCalls,
      rootCalls: tree.rootCalls.map(node => serializeNode(node))
    };

    const jsonString = JSON.stringify(serialized, null, 2);

    if (isBrowser) {
      // Browser: download file
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return filename;
    } else {
      // Node.js: write to file
      const fs = await import('fs/promises');
      await fs.writeFile(filename, jsonString);
      return filename;
    }
  }

  /**
   * Serialize a value for JSON export
   */
  serializeValue(value) {
    if (value === null || value === undefined) {
      return value;
    }
    
    const type = typeof value;
    
    // Handle circular references and complex objects
    try {
      if (type === 'function') {
        return `[Function: ${value.name || 'anonymous'}]`;
      }
      if (type === 'object') {
        if (Array.isArray(value)) {
          return value.map(v => this.serializeValue(v));
        }
        // Try to serialize, but limit depth
        return JSON.parse(JSON.stringify(value, (key, val) => {
          if (typeof val === 'function') {
            return `[Function: ${val.name || 'anonymous'}]`;
          }
          return val;
        }));
      }
      return value;
    } catch (error) {
      return `[Unable to serialize: ${error.message}]`;
    }
  }

  /**
   * Print tree to console
   * In browser: shows in browser console
   * In Node.js: shows in terminal
   */
  printTree(useTreeify = false) {
    if (useTreeify) {
      // Treeify requires async, but we'll handle it
      this.generateTreeifyTree().then(tree => {
        console.log(tree);
      }).catch(() => {
        // Fallback to regular tree
        console.log(this.generateTree());
      });
    } else {
      const tree = this.generateTree();
      console.log(tree);
      
      // Also log as object for better browser console viewing
      if (typeof window !== 'undefined') {
        const traceData = this.getTraceJSON();
        console.log('📊 Trace Data:', traceData);
        
        if (traceData.rootCalls && traceData.rootCalls.length > 0) {
          console.table(traceData.rootCalls.map(call => ({
            function: call.functionName,
            duration: call.duration !== null && call.duration !== undefined 
              ? `${call.duration.toFixed(2)}ms`
              : 'running...',
            children: call.children.length
          })));
        } else {
          console.warn('⚠️ No function calls recorded. Make sure you are using the traced functions!');
        }
      }
    }
  }

  /**
   * Get trace as JSON object (browser-friendly)
   */
  getTraceJSON() {
    const tree = this.tracer.getCallTree();
    
    const serializeNode = (node) => ({
      functionName: node.functionName,
      args: node.args,
      duration: node.duration,
      startTime: node.startTime,
      endTime: node.endTime,
      returnValue: this.serializeValue(node.returnValue),
      error: node.error,
      children: node.children.map(child => serializeNode(child))
    });

    return {
      timestamp: tree.timestamp,
      totalCalls: tree.totalCalls,
      rootCalls: tree.rootCalls.map(node => serializeNode(node))
    };
  }
}


#!/usr/bin/env node

/**
 * CLI tool for live tracing
 * Usage: context-trace <script.js> [options]
 *        npm run trace <script.js> [options]
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { getTracer } from './tracer.js';
import { Reporter } from './reporter.js';
import chalk from 'chalk';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function printUsage() {
  console.log(chalk.bold('context-trace – Automatic Function Call History Tracker\n'));
  console.log('Usage:');
  console.log('  context-trace <script.js> [options]\n');
  console.log('Options:');
  console.log('  --json, -j          Export trace to trace.json');
  console.log('  --output, -o <file>  Specify output file (default: trace.json)');
  console.log('  --treeify, -t        Use treeify format for console output');
  console.log('  --help, -h           Show this help message\n');
  console.log('Examples:');
  console.log('  context-trace app.js');
  console.log('  context-trace app.js --json');
  console.log('  context-trace app.js -o my-trace.json');
}

async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    printUsage();
    process.exit(0);
  }

  const scriptPath = args[0];
  const options = {
    json: args.includes('--json') || args.includes('-j'),
    output: getOptionValue(args, ['--output', '-o'], 'trace.json'),
    treeify: args.includes('--treeify') || args.includes('-t')
  };

  // Create a wrapper script that injects tracing
  const projectRoot = resolve(__dirname, '..');
  const scriptAbsPath = resolve(process.cwd(), scriptPath);
  const outputPath = resolve(process.cwd(), options.output);
  
  const wrapperScript = `
import { getTracer, enableAutoTrace } from '${projectRoot}/src/index.js';
import { Reporter } from '${projectRoot}/src/reporter.js';
import chalk from 'chalk';
import { pathToFileURL } from 'url';

async function run() {
  // Enable auto-tracing
  enableAutoTrace();

  // Import the target script
  const targetScript = '${scriptAbsPath}';
  await import(pathToFileURL(targetScript).href);

  // Give a moment for async operations to complete
  await new Promise(resolve => setTimeout(resolve, 100));

  // Print trace
  const tracer = getTracer();
  const reporter = new Reporter(tracer);
  reporter.printTree(${options.treeify});
  
  ${options.json ? `
  try {
    await reporter.exportJSON('${outputPath}');
    console.log(chalk.green('\\n✓ Trace exported to ${options.output}'));
  } catch (err) {
    console.error(chalk.red('\\n✗ Failed to export trace:'), err);
  }` : ''}
}

run().catch(err => {
  console.error(chalk.red('Error running script:'), err);
  process.exit(1);
});
`;

  // Write wrapper to temp file
  const fs = await import('fs/promises');
  const os = await import('os');
  const tempFile = `${os.tmpdir()}/context-trace-${Date.now()}.js`;
  await fs.writeFile(tempFile, wrapperScript);

  // Execute the wrapper
  const child = spawn('node', [tempFile], {
    stdio: 'inherit',
    cwd: process.cwd()
  });

  child.on('exit', async (code) => {
    // Clean up temp file
    try {
      await fs.unlink(tempFile);
    } catch (err) {
      // Ignore cleanup errors
    }
    process.exit(code || 0);
  });
}

function getOptionValue(args, flags, defaultValue) {
  for (let i = 0; i < args.length; i++) {
    if (flags.includes(args[i]) && i + 1 < args.length) {
      return args[i + 1];
    }
  }
  return defaultValue;
}

main().catch(err => {
  console.error(chalk.red('Error:'), err);
  process.exit(1);
});


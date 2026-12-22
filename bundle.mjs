#!/usr/bin/env zx
// TODO: enable type checking for this file.
import fs from 'node:fs/promises';
import 'zx/globals';

import { usePowerShell } from 'zx';

/* eslint-disable no-undef */

if (!process.argv[2]) {
  throw new Error('Please provide a version number.');
}

if (process.platform === 'win32') {
  usePowerShell();
  // for PowerShell compatibility
  $.prefix = '$ErrorActionPreference = "Stop";';
  $.postfix = '; exit $LastExitCode';
}

const { stdout: versionString } = await $`./build/rdk.exe version`;

if (versionString.trim() !== `rdk-cli v${process.argv[2]} (sea)`) {
  throw new Error(
    `Version mismatch! Expected: rdk-cli v${
      process.argv[2]
    } (sea), got: ${versionString.trim()}`
  );
}

await fs.mkdir('./tmp').catch(() => {});

await fs.rename('./build/rdk-linux', './tmp/rdk');
await $`tar -C ./tmp -cvzf rdk-linux-x86_64.tar.gz rdk`;
await fs.rm('./tmp/rdk');

await fs.rename('./build/rdk-macos', './tmp/rdk');
await $`tar -C ./tmp -cvzf rdk-macos-arm64.tar.gz rdk`;
await fs.rm('./tmp/rdk');

await fs.rename('./build/rdk.exe', './tmp/rdk.exe');
await $`Compress-Archive -Path ./tmp/rdk.exe -DestinationPath rdk-win-x86_64.zip`;
// Do not remove the win executable, it will be used for building the installer

await $`iscc setup.iss /dMyAppVersion=${process.argv[2]}`;

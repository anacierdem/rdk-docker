// TODO: enable type checking for this file.
// import '@jest/globals';
import fsp from 'fs/promises';
import path from 'path';
import os from 'os';
import 'zx/globals';

/* eslint-disable no-undef */

if (process.platform === 'win32') {
  // ADDITONAL Windows weirdness: docker is not found in the PATH when running
  // tests. I fixed this by moving the docker bin path to one up in the list.
  // Either there is a limit on path with this jest+zx setup or something else
  // was messing with the path. The other path was:
  // C:\Program Files (x86)\Windows Kits\10\Windows Performance Toolkit\
  // and it is definitely not the only one with spaces in it.

  // Default to cmd.exe on windows. o/w zx will try to use wsl etc. which the
  // user may not have node installed. Theorerically, we could use the node from
  // the wsl container but if it is on the host system you'd need to include the
  // extension like node.exe
  // The reason why I don't use powershell is because it does not support the `--`
  // syntax for passing arguments to the script due to a bug? in npm.ps1 that gets
  // installed locally via @semantic-release. It is introduced in node_modules\.bin
  // and that path is added to the child process' PATH causing it to take precedence
  // on powershell. Also see https://github.com/npm/cli/issues/3136
  $.shell = true;
  // Defaults to "set -euo pipefail;" o/w
  $.prefix = '';
}

let repositoryDir;
beforeAll(async () => {
  repositoryDir = process.cwd();

  // Make sure the cli is linked
  await $`npm link`;
  // Inside the project, the local cli is also inserted into the path
  // so we need to link it as well
  await $`npm link realitydevkit`;
}, 60000);

let projectDir;
let lastCommand;
let stopped = false;
afterEach(async () => {
  // Stop further execution before giving control to the continuation.
  stopped = true;
  // Wait until dead, then the next iteration will not happen as we `stopped` it.
  // This is only necessary for the timeout condition
  try {
    await lastCommand?.kill();
  } catch {
    // ignore
  }
  try {
    await $`rdk --verbose destroy`;
  } catch {
    // ignore
  }
  try {
    await fsp.rm(projectDir, {
      recursive: true,
      maxRetries: 3,
      retryDelay: 1000,
    });
  } catch {
    // ignore
  }
  lastCommand = undefined;
}, 60000);

beforeEach(async () => {
  stopped = false;

  // Windows' tmpdir returns a short path which is not compatible when doing one
  // of the internal comparisons in the rdk cli. So we use the parent
  // directory instead.
  const tmpDir =
    process.platform === 'win32' ? path.join(repositoryDir, '..') : os.tmpdir();
  projectDir = await fsp.mkdtemp(path.join(tmpDir, 'rdk-test-project-'));

  await cd(projectDir);
});

const runCommands = async (commands, beforeCommand) => {
  for (const command of commands) {
    await beforeCommand?.();
    // Do not invoke it as a tagged template literal. This will cause a parameter
    // replacement, which we don't want here.
    lastCommand = $([`rdk -v ${command}`]);
    await lastCommand;
    if (stopped) break;
  }
};

describe('Smoke tests', () => {
  // A set of commands that should not fail when run in sequence.
  const commands = [
    'make',
    'exec ls',
    'stop',
    'start',
    'update',
    'install',
    '--file=./build/hello.elf disasm main',
    'destroy',
    'help',
    'version',
  ];

  test.only('Can run a standard set of commands without failure', async () => {
    await runCommands(['init', 'init', ...commands, 'init -s submodule']);
  }, 300000);

  test('Can run a standard set of commands with subtree strategy', async () => {
    await runCommands([
      'init -s subtree -d ./rdk',
      'init -s subtree -d ./rdk',
      ...commands,
      'init -s subtree -d ./rdk',
    ]);
  }, 300000);

  // TODO: this will fail if the image is not compatible with the local rdk
  test('Can run a standard set of commands with a manual rdk vendor', async () => {
    // Copy the rdk files to the project directory with a non-standard name
    await fsp.cp(path.join(repositoryDir, 'rdk'), './rdk_test', {
      recursive: true,
    });

    await runCommands([
      'init -s manual -d ./rdk_test',
      'init -s manual -d ./rdk_test',
      ...commands,
      'init -s manual -d ./rdk_test',
    ]);
  }, 300000);

  test('Can still run make even if stopped', async () => {
    await $`rdk init`;
    await $`rdk`;
    await $`rdk make`;
  }, 200000);
});

describe('Additional verification', () => {
  // TODO: find a better way to test such stuff. Integration is good but makes
  // these really difficult to test. Or maybe we can have a flag to skip the build
  // step

  // TODO: this is the critical path, the performance can also be tested
  test('Can still start same container even if the container id is lost', async () => {
    await $`rdk init`;
    const { stdout: containerId } = await $`rdk start`;
    await fsp.rm('.git/rdk-docker-container');
    const { stdout: newContainerId } = await $`rdk start`;
    expect(newContainerId.trim()).toEqual(containerId.trim());
  }, 300000);

  test('should not start a new docker container on a second init', async () => {
    await $`rdk init`;
    const { stdout: containerId } = await $`rdk start`;
    // Ideally this second init should not re-install rdk file if they exist
    await $`rdk init`;
    expect((await $`rdk start`).stdout.trim()).toEqual(containerId.trim());
  }, 300000);

  test('should update only the image when --image flag is present', async () => {
    await $`rdk init`;
    const { stdout: containerId } = await $`rdk start`;
    const { stdout: image } =
      await $`docker container inspect ${containerId.trim()} --format "{{.Config.Image}}"`;
    const { stdout: branch } =
      await $`git -C ./rdk rev-parse --abbrev-ref HEAD`;

    expect(branch.trim()).toEqual('main');
    expect(image.trim()).toEqual('ghcr.io/n64brew/realitydevkit:latest');

    await $`rdk init --image="ghcr.io/n64brew/realitydevkit:main"`;
    const { stdout: newContainerId } = await $`rdk start`;
    const { stdout: newBranch } =
      await $`git -C ./rdk rev-parse --abbrev-ref HEAD`;

    expect(newBranch.trim()).toEqual('main');

    expect(newContainerId.trim()).not.toEqual(containerId);
    expect(
      (
        await $`docker container inspect ${newContainerId.trim()} --format "{{.Config.Image}}"`
      ).stdout.trim()
    ).toBe('ghcr.io/n64brew/realitydevkit:main');
  }, 200000);

  test.skip('should use the provided branch', async () => {
    await $`rdk init --branch=preview`;
    const { stdout: branch } =
      await $`git -C ./rdk rev-parse --abbrev-ref HEAD`;

    expect(branch.trim()).toEqual('preview');
  }, 200000);

  test.skip('should recover the submodule branch after a destroy', async () => {
    await $`rdk init --branch=preview`;
    await $`rdk destroy`;
    await $`rdk init`;
    const { stdout: newContainerId } = await $`rdk start`;
    const { stdout: branch } =
      await $`git -C ./rdk rev-parse --abbrev-ref HEAD`;

    expect(
      (
        await $`docker container inspect ${newContainerId.trim()} --format "{{.Config.Image}}"`
      ).stdout.trim()
    ).toBe('ghcr.io/dragonminded/rdk:preview');

    expect(branch.trim()).toEqual('preview');
  }, 300000);
});

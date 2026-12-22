const chalk = require('chalk').stderr;

const { CONTAINER_TARGET_PATH } = require('../constants');
const {
  spawnProcess,
  log,
  print,
  dockerExec,
  assert,
  ValidationError,
} = require('../helpers');

const {
  checkContainerAndClean,
  checkContainerRunning,
  destroyContainer,
} = require('../utils');

/**
 * Create a new container
 * @param {import('../project-info').RDKInfo} rdkInfo
 */
const initContainer = async (rdkInfo) => {
  assert(
    !process.env.DOCKER_CONTAINER,
    new Error('initContainer does not make sense in a container')
  );

  let newId;
  try {
    log('Creating new container...');
    newId = (
      await spawnProcess('docker', [
        'run',
        '-d', // Detached
        '--mount',
        'type=bind,source=' +
          rdkInfo.root +
          ',target=' +
          CONTAINER_TARGET_PATH, // Mount files
        '-w=' + CONTAINER_TARGET_PATH, // Set working directory
        "--add-host=host.docker.internal:host-gateway",
        rdkInfo.imageName,
        'tail',
        '-f',
        '/dev/null',
      ])
    ).trim();

    // chown the installation folder once on init
    const { uid, gid } = rdkInfo.userInfo;
    await dockerExec(
      {
        ...rdkInfo,
        containerId: newId,
      },
      [
        'chown',
        '-R',
        `${uid >= 0 ? uid : ''}:${gid >= 0 ? gid : ''}`,
        '/n64_toolchain',
      ]
    );
  } catch (e) {
    // Dispose the invalid container, clean and exit
    await destroyContainer({
      ...rdkInfo,
      containerId: newId,
    });
    log(
      chalk.red(
        'We were unable to initialize RDK. Done cleanup. Check following logs for the actual error.'
      )
    );
    throw e;
  }

  const name = await spawnProcess('docker', [
    'container',
    'inspect',
    newId,
    '--format',
    '{{.Name}}',
  ]);

  log(chalk.green(`Successfully initialized docker container: ${name.trim()}`));

  return newId;
};

/**
 * @param {import('../project-info').RDKInfo} rdkInfo
 */
const start = async (rdkInfo) => {
  assert(
    !process.env.DOCKER_CONTAINER,
    new Error('Cannot start a container when we are already in a container.')
  );

  const running =
    rdkInfo.containerId &&
    (await checkContainerRunning(rdkInfo.containerId));

  if (running) {
    log(`Container ${running} already running.`, true);
    return running;
  }

  let id = await checkContainerAndClean(rdkInfo);

  if (!id) {
    log(`Container does not exist, re-initializing...`, true);
    id = await initContainer(rdkInfo);
    return id;
  }

  log(`Starting container: ${id}`, true);
  await spawnProcess('docker', ['container', 'start', id]);

  return id;
};

module.exports = /** @type {const} */ ({
  name: 'start',
  /**
   * @param {import('../project-info').RDKInfo} rdkInfo
   */
  fn: async (rdkInfo) => {
    if (process.env.DOCKER_CONTAINER) {
      throw new ValidationError(`We are already in a container.`);
    }

    const containerId = await start(rdkInfo);
    print(containerId);
    return { ...rdkInfo, containerId };
  },
  start,
  forwardsRestParams: false,
  usage: {
    name: 'start',
    summary: 'Start the container for current project.',
    description: `Start the container assigned to the current RDK project. Will first attempt to start an existing container if found, followed by a new container run and installation similar to the \`install\` action. Will always print out the container id to stdout on success except when verbose is set.

      Must be run in an initialized RDK project.`,
  },
});

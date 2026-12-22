const { spawnProcess, ValidationError } = require('../helpers');

const { checkContainerRunning } = require('../utils');

/**
 * @param {import('../project-info').RDKInfo} rdkInfo
 * @returns {Promise<import('../project-info').RDKInfo | void>}
 */
const stop = async (rdkInfo) => {
  if (process.env.DOCKER_CONTAINER) {
    throw new ValidationError(
      `Not possible to stop the container from inside.`
    );
  }

  const running =
    rdkInfo.containerId &&
    (await checkContainerRunning(rdkInfo.containerId));
  if (!running) {
    return;
  }

  await spawnProcess('docker', ['container', 'stop', running]);
  return rdkInfo;
};

module.exports = /** @type {const} */ ({
  name: 'stop',
  fn: stop,
  forwardsRestParams: false,
  usage: {
    name: 'stop',
    summary: 'Stop the container for current project.',
    description: `Stop the container assigned to the current RDK project.

      Must be run in an initialized RDK project.`,
  },
});

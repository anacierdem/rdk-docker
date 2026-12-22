const { installDependencies } = require('../utils');
const { start } = require('./start');

/**
 * Updates the image if flag is provided and install vendors onto the container.
 * We should probably remove the image installation responsibility from this
 * action but it might be a breaking change.
 * @param {import('../project-info').RDKInfo} rdkInfo
 */
const install = async (rdkInfo) => {
  let updatedInfo = rdkInfo;

  if (!process.env.DOCKER_CONTAINER) {
    // Make sure existing one is running
    updatedInfo = {
      ...updatedInfo,
      containerId: await start(rdkInfo),
    };
  }

  // Re-install vendors on new image
  // TODO: skip this if unnecessary
  await installDependencies(updatedInfo);
  return updatedInfo;
};

module.exports = /** @type {const} */ ({
  name: 'install',
  fn: install,
  forwardsRestParams: false,
  usage: {
    name: 'install',
    summary: 'Vendor RDK as is.',
    description: `Attempts to build and install everything RDK related into the container. This includes all the tools and third parties used by RDK except for the toolchain. If you have made changes to RDK, you can execute this action to build everything based on your changes. Requires you to have an intact vendoring target (also see the \`--directory\` flag). If you are not working on RDK itself, you can just use the \`update\` action instead.

    Must be run in an initialized RDK project. This can be useful to recover from a half-baked container.`,
  },
});

const { log, assert } = require('../helpers');
const { RDK_GIT: RDK_GIT } = require('../constants');
const {
  runGit,
  installDependencies,
  updateImage,
  destroyContainer,
} = require('../utils');
const { start } = require('./start');

/**
 * @param {import('../project-info').RDKInfo} rdkInfo
 */
async function syncImageAndStart(rdkInfo) {
  assert(
    !process.env.DOCKER_CONTAINER,
    new Error(
      '[syncImageAndStart] We should already know we are in a container.'
    )
  );

  const oldImageName = rdkInfo.imageName;
  const imageName = rdkInfo.options.DOCKER_IMAGE ?? oldImageName;
  // If an image is provided, always attempt to install it
  // See https://github.com/anacierdem/rdk-docker/issues/47
  if (oldImageName !== imageName) {
    log(`Updating image from \`${oldImageName}\` to \`${imageName}\``);
  } else {
    log(`Updating image \`${oldImageName}\``);
  }

  // Download the new image and if it is different, re-create the container
  if (await updateImage(rdkInfo, imageName)) {
    await destroyContainer(rdkInfo);
  }

  return {
    ...rdkInfo,
    imageName,
    containerId: await start({
      ...rdkInfo,
      imageName,
    }),
  };
}

/**
 * @param {import('../project-info').RDKInfo} info
 */
const update = async (info) => {
  info = await syncImageAndStart(info);

  if (info.vendorStrategy !== 'manual') {
    log(`Updating ${info.vendorStrategy}...`);
  }

  if (info.vendorStrategy === 'submodule') {
    await runGit(info, [
      'submodule',
      'update',
      '--remote',
      '--merge',
      info.vendorDirectory,
    ]);
  } else if (info.vendorStrategy === 'subtree') {
    await runGit(info, [
      'subtree',
      'pull',
      '--prefix',
      info.vendorDirectory,
      RDK_GIT,
      info.activeBranchName,
      '--squash',
    ]);
  }

  await installDependencies(info);
};

module.exports = /** @type {const} */ ({
  name: 'update',
  fn: update,
  forwardsRestParams: false,
  usage: {
    name: 'update',
    summary: 'Update RDK and do an install.',
    description: `Will update the docker image and if you are using auto-vendoring (see \`--strategy\`), will also update the submodule/subtree from the remote branch (\`trunk\`) with a merge/squash strategy and then perform a \`rdk install\`. You can use the \`install\` action to only update all RDK related artifacts in the container.

      Must be run in an initialized RDK project.`,
    group: ['docker'],
  },
});

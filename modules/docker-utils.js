/**
 *
 * @param {import('./project-info').RDKInfo} rdkInfo
 */
function dockerHostUserParams(rdkInfo) {
  const { uid, gid } = rdkInfo.userInfo;
  return ['-u', `${uid >= 0 ? uid : ''}:${gid >= 0 ? gid : ''}`];
}

module.exports = {
  dockerHostUserParams,
};

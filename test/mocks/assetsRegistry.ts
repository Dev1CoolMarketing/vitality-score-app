export const registerAsset = jest.fn(() => 1);

export const getAssetByID = jest.fn(() => ({
  exists: true,
  fileHashes: ['md5'],
  fileSystemLocation: '/full/path/to/directory',
  hash: 'md5',
  height: 1,
  httpServerLocation: '/assets/full/path/to/directory',
  name: 'name',
  scales: [1],
  type: 'png',
  uri: 'uri',
  width: 1,
}));

const { withGradleProperties } = require('@expo/config-plugins');

// @react-native-async-storage/async-storage caps its Android SQLite database at
// 6 MB by default — for the WHOLE app, not per key. The chapter disk cache,
// library, journeys and sync metadata all share it, and once it is full every
// setItem rejects: highlights and notes look saved and vanish on relaunch.
// The library reads this Gradle property to size the database instead.
const PROPERTY_KEY = 'AsyncStorage_db_size_in_MB';
const DEFAULT_SIZE_MB = 50;

function setAsyncStorageSize(properties, sizeInMB) {
  const kept = properties.filter(
    item => !(item.type === 'property' && item.key === PROPERTY_KEY),
  );
  kept.push({ type: 'property', key: PROPERTY_KEY, value: String(sizeInMB) });
  return kept;
}

module.exports = (config, { sizeInMB = DEFAULT_SIZE_MB } = {}) =>
  withGradleProperties(config, mod => {
    mod.modResults = setAsyncStorageSize(mod.modResults, sizeInMB);
    return mod;
  });
module.exports.setAsyncStorageSize = setAsyncStorageSize;
module.exports.PROPERTY_KEY = PROPERTY_KEY;

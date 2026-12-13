const config = require('./config/env');
const store = require('./db/store');
const createApp = require('./app');

const app = createApp();

app.listen(config.port, () => {
    console.log(`Santa Adventure API listening on port ${config.port} (${config.nodeEnv}, storage: ${store.mode})`);
});

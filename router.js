'use strict';

function createRouter({ logger }) {
  const routes = [];

  function addRoute(route) {
    routes.push(route);
    logger.info('Route registered', { name: route.name });
  }

  async function handleMessage(message) {
    for (const route of routes) {
      let matched = false;

      try {
        matched = route.match(message);
      } catch (err) {
        logger.error('Route match error', { route: route.name });
        continue;
      }

      if (!matched) continue;

      logger.info('Route matched', {
        route: route.name,
        chatId: message.chatId,
      });

      try {
        await route.handle(message);
      } catch (err) {
        logger.error('Route handler error', {
          route: route.name,
          error: err.message,
        });
      }
    }
  }

  return { addRoute, handleMessage };
}

module.exports = { createRouter };
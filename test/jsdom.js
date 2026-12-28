const BaseEnvironment = require('@jest/environment-jsdom-abstract').default;
const jsdom = require('jsdom');

module.exports = class JSDOMEnvironment extends BaseEnvironment {
  constructor(config, context) {
    super(config, context, jsdom);
  }
};

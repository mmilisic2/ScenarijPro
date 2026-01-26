const { Sequelize } = require('sequelize');

const sequelize = new Sequelize('wt26', 'root', 'password', { host: 'localhost', dialect: 'mysql', logging: false });

const Scenario = require('./Scenario')(sequelize);
const Line = require('./Line')(sequelize);
const Delta = require('./Delta')(sequelize);
const Checkpoint = require('./Checkpoint')(sequelize);

Scenario.hasMany(Line, { foreignKey: 'scenarioId', onDelete: 'CASCADE', constraints: false, as: 'lines' });
Line.belongsTo(Scenario, { foreignKey: 'scenarioId', constraints: false, as: 'scenario' });

Scenario.hasMany(Delta, { foreignKey: 'scenarioId', onDelete: 'CASCADE', constraints: false, as: 'deltas' });
Delta.belongsTo(Scenario, { foreignKey: 'scenarioId', constraints: false, as: 'scenario' });

Scenario.hasMany(Checkpoint, { foreignKey: 'scenarioId', onDelete: 'CASCADE', constraints: false, as: 'checkpoints' });
Checkpoint.belongsTo(Scenario, { foreignKey: 'scenarioId', constraints: false, as: 'scenario' });


module.exports = {
  sequelize,
  Scenario,
  Line,
  Delta,
  Checkpoint
};
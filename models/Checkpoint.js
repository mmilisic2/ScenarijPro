const { Sequelize } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('Checkpoint', {
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      field: 'id'
    },
    scenarioId: {
  type: Sequelize.INTEGER,
  allowNull: false,
  field: 'scenario_id'
},
    timestamp: {
      type: Sequelize.INTEGER,
      allowNull: false,
      field: 'timestamp'
    }
  }, {
    tableName: 'Checkpoint',
    timestamps: false
  });
};
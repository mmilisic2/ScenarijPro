const { Sequelize } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('Line', {
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      field: 'id'
    },
    lineId: {
      type: Sequelize.INTEGER,
      allowNull: false,
      field: 'line_id'
    },
    text: {
      type: Sequelize.TEXT,
      allowNull: true,
      field: 'text'
    },
    nextLineId: {
      type: Sequelize.INTEGER,
      allowNull: true,
      field: 'next_line_id'
    },
    scenarioId: {
  type: Sequelize.INTEGER,
  allowNull: false,
  field: 'scenario_id'
}

  }, {
    tableName: 'Line',
    timestamps: false
  });
};
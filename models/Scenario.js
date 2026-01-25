const { Sequelize } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('Scenario', {
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      field: 'id'
    },
    title: {
      type: Sequelize.STRING,
      allowNull: false,
      field: 'title'
    }
  }, {
    tableName: 'Scenario',
    timestamps: false
  });
};
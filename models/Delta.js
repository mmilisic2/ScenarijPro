const { Sequelize } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('Delta', {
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
    type: {
      type: Sequelize.STRING,
      allowNull: false,
      validate: {
        isIn: {
          args: [['line_update', 'char_rename']],
          msg: "Tip mora biti 'line_update' ili 'char_rename'"
        }
      },
      field: 'type'
    },
    lineId: {
      type: Sequelize.INTEGER,
      allowNull: true,
      field: 'line_id'
    },
    nextLineId: {
      type: Sequelize.INTEGER,
      allowNull: true,
      field: 'next_line_id'
    },
    content: {
      type: Sequelize.TEXT,
      allowNull: true,
      field: 'content'
    },
    oldName: {
      type: Sequelize.STRING,
      allowNull: true,
      field: 'old_name'
    },
    newName: {
      type: Sequelize.STRING,
      allowNull: true,
      field: 'new_name'
    },
    timestamp: {
      type: Sequelize.INTEGER,
      allowNull: false,
      field: 'timestamp'
    }
  }, {
    tableName: 'Delta',
    timestamps: false
  });
};
const { Sequelize, DataTypes } = require('sequelize');
const path = require('path');

// SQLite veritabanı
const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: path.join(__dirname, 'database.sqlite')
});

// Kullanıcı modeli
const User = sequelize.define('User', {
    name: { type: DataTypes.STRING, allowNull: false },
    surname: { type: DataTypes.STRING, allowNull: false },
    phone: { type: DataTypes.STRING, allowNull: false },
    block: { type: DataTypes.STRING, allowNull: false },
    floor: { type: DataTypes.STRING, allowNull: false },
    apartment: { type: DataTypes.STRING, allowNull: false },
    role: { type: DataTypes.ENUM('admin', 'personnel', 'user'), defaultValue: 'user' },
    password: { type: DataTypes.STRING, allowNull: false }
});

// Şikayet modeli
const Complaint = sequelize.define('Complaint', {
    userId: { type: DataTypes.INTEGER, allowNull: false },
    category: { type: DataTypes.ENUM('arıza', 'temizlik', 'güvenlik', 'gürültü', 'öneri', 'istek'), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    photo: { type: DataTypes.STRING, allowNull: true },
    status: { type: DataTypes.ENUM('iletildi', 'işlemde', 'yapıldı'), defaultValue: 'iletildi' }
});

// İlişki
User.hasMany(Complaint, { foreignKey: 'userId' });
Complaint.belongsTo(User, { foreignKey: 'userId' });

module.exports = { sequelize, User, Complaint };


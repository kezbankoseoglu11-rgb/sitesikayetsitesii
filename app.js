const express = require('express');
const session = require('express-session');
const multer = require('multer');
const path = require('path');
const { Sequelize, DataTypes } = require('sequelize');

const app = express();
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');

// --- Session ---
app.use(session({
    secret: 'gizli-key',
    resave: false,
    saveUninitialized: true
}));

// --- DB Setup ---
const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: 'database.sqlite'
});

// --- Models ---
const User = sequelize.define('User', {
    name: DataTypes.STRING,
    surname: DataTypes.STRING,
    phone: { type: DataTypes.STRING, unique: true },
    block: DataTypes.STRING,
    floor: DataTypes.STRING,
    apartment: DataTypes.STRING,
    role: { type: DataTypes.STRING, defaultValue: 'user' },
    password: DataTypes.STRING
});

const Complaint = sequelize.define('Complaint', {
    userId: DataTypes.INTEGER,
    category: DataTypes.STRING,
    description: DataTypes.TEXT,
    photo: DataTypes.STRING,
    status: { type: DataTypes.STRING, defaultValue: 'iletildi' } // iletildi, işlemde, beklemede, yapıldı
});

User.hasMany(Complaint, { foreignKey: 'userId' });
Complaint.belongsTo(User, { foreignKey: 'userId' });

// --- Multer ---
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'public/uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

// --- Routes ---

// Login
app.get('/login', (req, res) => res.render('login', { error: null }));

app.post('/login', async (req, res) => {
    const { phone, password } = req.body;
    const user = await User.findOne({ where: { phone, password } });
    if (!user) return res.render('login', { error: 'Hatalı kullanıcı veya şifre' });

    req.session.userId = user.id;
    req.session.role = user.role;

    if (user.role === 'admin') return res.redirect('/admin/dashboard');
    if (user.role === 'staff') return res.redirect('/staff/dashboard');
    res.redirect('/user/dashboard');
});

// Register
app.get('/register', (req, res) => res.render('register', { error: null }));

app.post('/register', async (req, res) => {
    const { name, surname, phone, block, floor, apartment, password, role } = req.body;
    const existing = await User.findOne({ where: { phone } });
    if (existing) return res.render('register', { error: 'Bu telefon zaten kayıtlı' });

    const newUser = await User.create({ name, surname, phone, block, floor, apartment, password, role });

    req.session.userId = newUser.id;
    req.session.role = newUser.role;

    if (role === 'admin') return res.redirect('/admin/dashboard');
    if (role === 'staff') return res.redirect('/staff/dashboard');
    res.redirect('/user/dashboard');
});

// Logout
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

// --- User Dashboard ---
app.get('/user/dashboard', async (req, res) => {
    if (!req.session.userId) return res.redirect('/login');
    const user = await User.findByPk(req.session.userId);
    const complaints = await Complaint.findAll({ where: { userId: user.id } });
    res.render('dashboard_user', { user, complaints });
});

// Create complaint
app.post('/complaint/create', upload.single('photo'), async (req, res) => {
    if (!req.session.userId) return res.redirect('/login');
    const { category, description } = req.body;
    const photo = req.file ? '/uploads/' + req.file.filename : null;
    await Complaint.create({ userId: req.session.userId, category, description, photo });
    res.redirect('/user/dashboard');
});

// Delete complaint (kullanıcı sadece kendi şikayetini silebilir)
app.post('/complaint/delete/:id', async (req, res) => {
    if (!req.session.userId) return res.redirect('/login');
    const complaint = await Complaint.findByPk(req.params.id);
    if (complaint && complaint.userId === req.session.userId && complaint.status !== 'yapıldı') {
        await complaint.destroy();
    }
    res.redirect('/user/dashboard');
});

// --- Staff Dashboard ---
app.get('/staff/dashboard', async (req, res) => {
    if (!req.session.userId || req.session.role !== 'staff') return res.redirect('/login');
    const complaints = await Complaint.findAll({ include: User });
    const user = await User.findByPk(req.session.userId);
    res.render('dashboard_staff', { complaints, user });
});

// Update complaint status (staff)
app.post('/staff/update-status/:id', async (req, res) => {
    if (!req.session.userId || req.session.role !== 'staff') return res.redirect('/login');
    const complaint = await Complaint.findByPk(req.params.id);
    if (complaint) {
        complaint.status = req.body.status;
        await complaint.save();
    }
    res.redirect('/staff/dashboard');
});

// --- Admin Dashboard ---
app.get('/admin/dashboard', async (req, res) => {
    if (!req.session.userId || req.session.role !== 'admin') return res.redirect('/login');
    const users = await User.findAll();
    const complaints = await Complaint.findAll({ include: User });
    const user = await User.findByPk(req.session.userId);
    res.render('dashboard_admin', { users, complaints, user });
});

// --- Forgot Password ---
app.get('/forgot-password', (req, res) => {
    res.render('forgot_password', { error: null, success: null });
});

app.post('/forgot-password', async (req, res) => {
    const { phone, oldPassword, newPassword, confirmPassword } = req.body;
    const user = await User.findOne({ where: { phone } });

    let error = null;
    let success = null;

    if (!user) {
        error = 'Kullanıcı bulunamadı!';
    } else if (user.password !== oldPassword) {
        error = 'Eski şifre yanlış!';
    } else if (newPassword !== confirmPassword) {
        error = 'Yeni şifreler uyuşmuyor!';
    } else {
        user.password = newPassword;
        await user.save();
        success = 'Şifre başarıyla değiştirildi!';
    }

    res.render('forgot_password', { error, success });
});

// --- Server Start ---
sequelize.sync().then(() => {
    console.log('DB hazır!');
    app.listen(3000, () => console.log('Sunucu http://localhost:3000'));
});

const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// MongoDB Models
const userSchema = new mongoose.Schema({
    username: { type: String, unique: true, required: true },
    password: { type: String, required: true },
    email: { type: String, required: true },
    fullName: { type: String, default: '' },
    phone: { type: String, default: '' },
    country: { type: String, default: '' },
    location: { type: String, default: '' },
    language: { type: String, default: 'en' },
    commPref: { type: String, default: 'email' },
    twoFactorPref: { type: String, default: 'email' },
    employmentStatus: { type: String, default: '' },
    occupation: { type: String, default: '' },
    employer: { type: String, default: '' },
    accountType: { type: String, default: 'individual' },
    experienceLevel: { type: String, default: 'intermediate' },
    investmentObjective: { type: String, default: 'balanced' },
    riskTolerance: { type: String, default: 'moderate' },
    timeHorizon: { type: String, default: 'medium' },
    dividendPref: { type: String, default: 'reinvest' },
    thematicPreferences: { type: [String], default: [] },
    verificationStatus: { type: String, default: 'pending' },
    onboardingStep: { type: String, default: 'profile_completed' },
    balance: { type: Number, default: 50000 },
    role: { type: String, default: 'user' },
    holdings: { type: Array, default: [] },
    transactions: { type: Array, default: [] },
    withdrawalRequests: { type: Array, default: [] },
    isActive: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now }
});

const userSessionSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ipAddress: { type: String, required: true },
    deviceInfo: { type: String, default: 'Unknown Device' },
    userAgent: { type: String },
    loggedInAt: { type: Date, default: Date.now },
    lastActive: { type: Date, default: Date.now }
});

const stockSchema = new mongoose.Schema({
    id: { type: Number, unique: true },
    name: String,
    category: { type: String, default: 'Equity' },
    price: Number,
    change: Number
});

const settingSchema = new mongoose.Schema({
    key: { type: String, unique: true },
    value: mongoose.Schema.Types.Mixed,
    updatedAt: { type: Date, default: Date.now }
});

const supportMessageSchema = new mongoose.Schema({
    userId: { type: String, required: true, index: true },
    username: { type: String, default: '' },
    sender: { type: String, enum: ['user', 'admin'], required: true },
    text: { type: String, required: true },
    time: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
});

const portalStateSchema = new mongoose.Schema({
    userId: { type: String, unique: true, required: true },
    watchlist: { type: [String], default: ['AAPL', 'MSFT', 'JPM'] },
    transfers: { type: Array, default: [] },
    deposits: { type: Array, default: [] },
    externalAccounts: { type: Array, default: [] },
    trustedContacts: { type: Array, default: [] },
    updatedAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const UserSession = mongoose.model('UserSession', userSessionSchema);
const Stock = mongoose.model('Stock', stockSchema);
const Setting = mongoose.model('Setting', settingSchema);
const SupportMessage = mongoose.model('SupportMessage', supportMessageSchema);
const PortalState = mongoose.model('PortalState', portalStateSchema);

async function initData() {
    const stockCount = await Stock.countDocuments();
    if (stockCount === 0) {
        await Stock.insertMany([
            { id: 1, name: 'TechGrowth', category: 'Tech', price: 245.50, change: 5.2 },
            { id: 2, name: 'GreenEnergy', category: 'ESG', price: 89.75, change: 12.3 },
            { id: 3, name: 'HealthPlus', category: 'Healthcare', price: 156.30, change: -2.1 },
            { id: 4, name: 'AICorp', category: 'Tech', price: 432.80, change: 8.7 },
            { id: 5, name: 'CryptoWorld', category: 'Digital', price: 67.25, change: 15.4 },
            { id: 6, name: 'RealEstate', category: 'REIT', price: 312.60, change: 3.2 }
        ]);
    }

    const adminUsername = (process.env.SEED_ADMIN_USER || 'admin').trim();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'admin123';
    const demoUsername = (process.env.SEED_DEMO_USER || 'demo').trim();
    const demoPassword = process.env.SEED_DEMO_PASSWORD || 'demo123';
    const forceResetSeedUsers = process.env.FORCE_RESET_SEED_USERS === 'true';

    let adminUser = await User.findOne({ username: adminUsername });
    if (!adminUser) {
        const hashedPassword = await bcrypt.hash(adminPassword, 10);
        adminUser = await User.create({
            username: adminUsername,
            password: hashedPassword,
            email: 'admin@broker.com',
            balance: 0,
            role: 'admin',
            verificationStatus: 'verified',
            isActive: true
        });
    } else if (forceResetSeedUsers) {
        adminUser.password = await bcrypt.hash(adminPassword, 10);
        adminUser.role = 'admin';
        adminUser.isActive = true;
        await adminUser.save();
    }

    let demoUser = await User.findOne({ username: demoUsername });
    if (!demoUser) {
        const hashedPassword = await bcrypt.hash(demoPassword, 10);
        demoUser = await User.create({
            username: demoUsername,
            password: hashedPassword,
            email: 'demo@user.com',
            fullName: 'Demo Client',
            balance: 50000,
            role: 'user',
            verificationStatus: 'pending',
            isActive: true
        });
    } else if (forceResetSeedUsers) {
        demoUser.password = await bcrypt.hash(demoPassword, 10);
        demoUser.isActive = true;
        await demoUser.save();
    }

    const cryptoSetting = await Setting.findOne({ key: 'crypto_wallets' });
    if (!cryptoSetting) {
        await Setting.create({
            key: 'crypto_wallets',
            value: {
                btc: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
                eth: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb5',
                usdt_trc20: 'TQm9x6nZ7QyX8wLpR3sKjH2gFd1cVbNmA',
                usdt_erc20: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb5'
            }
        });
    }

    const bankSetting = await Setting.findOne({ key: 'bank_info' });
    if (!bankSetting) {
        await Setting.create({
            key: 'bank_info',
            value: {
                bankName: 'Northfield Clearing Bank',
                accountName: 'Northfield Investment Services',
                accountNumber: '1234567890',
                routingNumber: '021000021',
                swiftCode: 'NRTHUS33',
                wireInstructions: 'Please contact customer support before initiating a wire transfer.'
            }
        });
    }
}

// Connect to MongoDB and run idempotent seeding after connection
mongoose.connection.on('connected', () => {
    console.log('MongoDB connected');
    initData().catch(err => console.error('initData error:', err));
});

mongoose.connection.on('error', err => {
    console.error('MongoDB error:', err);
});

mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/broker');

function getClientIp(req) {
    return req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
}

function getDeviceInfo(req) {
    const userAgent = req.headers['user-agent'] || 'Unknown';
    if (userAgent.includes('iPhone')) return 'iPhone';
    if (userAgent.includes('iPad')) return 'iPad';
    if (userAgent.includes('Android')) return 'Android Phone';
    if (userAgent.includes('Windows')) return 'Windows PC';
    if (userAgent.includes('Mac')) return 'Mac Computer';
    if (userAgent.includes('Linux')) return 'Linux Computer';
    return 'Unknown Device';
}

async function auth(req, res, next) {
    const rawHeader = req.headers.authorization || '';
    const token = rawHeader.startsWith('Bearer ') ? rawHeader.slice(7).trim() : rawHeader.trim();
    if (!token) return res.status(401).json({ error: 'No token' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'mysecretkey');
        const user = await User.findById(decoded.userId);
        if (!user) return res.status(401).json({ error: 'User not found' });
        req.user = user;
        req.userId = String(decoded.userId);
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Invalid token' });
    }
}

// ============ REGISTER ROUTE ============
app.post('/api/register', async (req, res) => {
    try {
        const {
            fullName, username, email, password, confirmPassword,
            twoFactorPref, phone, country, location, language, commPref,
            employmentStatus, occupation, employer, accountType, experienceLevel,
            investmentObjective, riskTolerance, timeHorizon, dividendPref,
            thematicPreferences
        } = req.body;

        const cleanUsername = String(username || '').trim();
        const cleanEmail = String(email || '').trim().toLowerCase();

        if (!fullName || !cleanUsername || !cleanEmail || !password || !country) {
            return res.status(400).json({ error: 'Missing required fields' });
        }
        if (password.length < 8) {
            return res.status(400).json({ error: 'Password must be at least 8 characters' });
        }
        if (confirmPassword !== undefined && password !== confirmPassword) {
            return res.status(400).json({ error: 'Passwords do not match' });
        }

        const existing = await User.findOne({ $or: [{ username: cleanUsername }, { email: cleanEmail }] });
        if (existing) {
            return res.status(400).json({ error: 'Username or email already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const created = await User.create({
            fullName,
            username: cleanUsername,
            email: cleanEmail,
            password: hashedPassword,
            twoFactorPref: twoFactorPref || 'email',
            phone: phone || '',
            country,
            location: location || '',
            language: language || 'en',
            commPref: commPref || 'email',
            employmentStatus: employmentStatus || '',
            occupation: occupation || '',
            employer: employer || '',
            accountType: accountType || 'individual',
            experienceLevel: experienceLevel || 'beginner',
            investmentObjective: investmentObjective || 'balanced',
            riskTolerance: riskTolerance || 'moderate',
            timeHorizon: timeHorizon || 'medium',
            dividendPref: dividendPref || 'reinvest',
            thematicPreferences: Array.isArray(thematicPreferences) ? thematicPreferences : [],
            verificationStatus: 'pending',
            onboardingStep: 'profile_completed',
            balance: 0,
            role: 'user',
            isActive: true
        });

        await PortalState.create({ userId: String(created._id) });
        res.json({ success: true, userId: created._id, verificationStatus: created.verificationStatus });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============ LOGIN ROUTE WITH DEVICE LIMIT ============
app.post('/api/login', async (req, res) => {
    try {
        const rawIdentifier = String(req.body?.username ?? req.body?.email ?? '').trim();
        const password = String(req.body?.password ?? '');
        if (!rawIdentifier || !password) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        const user = await User.findOne({
            $or: [
                { username: rawIdentifier },
                { email: rawIdentifier.toLowerCase() }
            ]
        });
        if (!user) return res.status(400).json({ error: 'Invalid credentials' });
        if (!user.isActive) return res.status(400).json({ error: 'Account disabled' });

        const valid = await bcrypt.compare(password, user.password);
        if (!valid) return res.status(400).json({ error: 'Invalid credentials' });

        const ipAddress = getClientIp(req);
        const deviceInfo = getDeviceInfo(req);
        const userAgent = req.headers['user-agent'];

        if (user.role !== 'admin') {
            const activeSessions = await UserSession.find({ userId: user._id });
            const existingSession = activeSessions.find(s => s.ipAddress === ipAddress);

            if (!existingSession && activeSessions.length >= 2) {
                return res.status(403).json({
                    error: 'Maximum 2 devices allowed. Please logout from another device first.'
                });
            }

            if (existingSession) {
                existingSession.lastActive = new Date();
                existingSession.deviceInfo = deviceInfo;
                existingSession.userAgent = userAgent;
                await existingSession.save();
            } else {
                await UserSession.create({
                    userId: user._id,
                    ipAddress,
                    deviceInfo,
                    userAgent,
                    loggedInAt: new Date(),
                    lastActive: new Date()
                });
            }
        }

        const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET || 'mysecretkey');
        res.json({
            success: true,
            token,
            user: {
                id: user._id,
                username: user.username,
                fullName: user.fullName,
                role: user.role,
                balance: user.balance,
                verificationStatus: user.verificationStatus
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/logout', auth, async (req, res) => {
    try {
        const ipAddress = getClientIp(req);
        await UserSession.findOneAndDelete({ userId: req.userId, ipAddress });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/me', auth, async (req, res) => {
    const user = await User.findById(req.userId).select('-password');
    res.json(user);
});

app.get('/api/stocks', async (req, res) => {
    const stocks = await Stock.find();
    res.json(stocks);
});

app.get('/api/payment-methods', auth, async (req, res) => {
    const cryptoWallets = await Setting.findOne({ key: 'crypto_wallets' });
    const bankInfo = await Setting.findOne({ key: 'bank_info' });
    res.json({
        crypto: cryptoWallets?.value || {},
        bank: bankInfo?.value || {}
    });
});

// ============ USER PORTAL STATE & SUPPORT ============
app.get('/api/portal-state', auth, async (req, res) => {
    const state = await PortalState.findOneAndUpdate(
        { userId: req.userId },
        { $setOnInsert: { userId: req.userId } },
        { upsert: true, new: true }
    );
    res.json(state);
});

app.post('/api/portal-state', auth, async (req, res) => {
    const { watchlist, transfers, deposits, externalAccounts, trustedContacts } = req.body;
    const state = await PortalState.findOneAndUpdate(
        { userId: req.userId },
        {
            $set: {
                ...(Array.isArray(watchlist) ? { watchlist } : {}),
                ...(Array.isArray(transfers) ? { transfers } : {}),
                ...(Array.isArray(deposits) ? { deposits } : {}),
                ...(Array.isArray(externalAccounts) ? { externalAccounts } : {}),
                ...(Array.isArray(trustedContacts) ? { trustedContacts } : {}),
                updatedAt: new Date()
            }
        },
        { upsert: true, new: true }
    );
    res.json({ success: true, state });
});

app.get('/api/support/messages', auth, async (req, res) => {
    const messages = await SupportMessage.find({
        $or: [{ userId: req.userId }, { userId: req.user.username }]
    }).sort({ createdAt: 1 });
    res.json({ messages });
});

app.post('/api/support/messages', auth, async (req, res) => {
    const text = String(req.body?.text || '').trim();
    if (!text) return res.status(400).json({ error: 'Message text required' });

    const msg = await SupportMessage.create({
        userId: req.userId,
        username: req.user.username,
        sender: 'user',
        text,
        time: new Date().toLocaleString()
    });
    res.json({ success: true, message: msg });
});

// ============ BUY / SELL / WITHDRAW ============
app.post('/api/buy', auth, async (req, res) => {
    try {
        const { stockId, quantity, paymentMethod } = req.body;
        const user = await User.findById(req.userId);
        const stock = await Stock.findOne({ id: stockId });
        if (!stock) return res.status(404).json({ error: 'Stock not found' });

        const totalCost = stock.price * quantity;
        if (totalCost > user.balance) return res.status(400).json({ error: 'Insufficient balance' });

        user.balance -= totalCost;
        let holding = user.holdings.find(h => h.stockId === stockId);
        if (holding) {
            holding.quantity += quantity;
            holding.totalInvestment += totalCost;
            holding.avgPrice = holding.totalInvestment / holding.quantity;
        } else {
            user.holdings.push({ stockId, stockName: stock.name, quantity, avgPrice: stock.price, totalInvestment: totalCost });
        }

        user.transactions.unshift({
            date: new Date().toLocaleString(),
            type: 'BUY',
            stock: stock.name,
            shares: quantity,
            price: stock.price,
            total: totalCost,
            paymentMethod,
            status: 'completed'
        });

        await user.save();
        res.json({ success: true, balance: user.balance });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/sell', auth, async (req, res) => {
    try {
        const { stockId, quantity } = req.body;
        const user = await User.findById(req.userId);
        const stock = await Stock.findOne({ id: stockId });
        const holdingIndex = user.holdings.findIndex(h => h.stockId === stockId);
        if (holdingIndex === -1) return res.status(400).json({ error: 'No shares to sell' });

        const holding = user.holdings[holdingIndex];
        if (holding.quantity < quantity) return res.status(400).json({ error: 'Not enough shares' });

        const totalValue = stock.price * quantity;
        const profitLoss = totalValue - (holding.avgPrice * quantity);
        user.balance += totalValue;

        if (holding.quantity === quantity) {
            user.holdings.splice(holdingIndex, 1);
        } else {
            holding.quantity -= quantity;
            holding.totalInvestment -= holding.avgPrice * quantity;
        }

        user.transactions.unshift({
            date: new Date().toLocaleString(),
            type: 'SELL',
            stock: stock.name,
            shares: quantity,
            price: stock.price,
            total: totalValue,
            profitLoss,
            status: 'completed'
        });

        await user.save();
        res.json({ success: true, balance: user.balance });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/withdraw', auth, async (req, res) => {
    try {
        const { amount, bankName, accountNumber, accountHolder, ifscCode } = req.body;
        const user = await User.findById(req.userId);
        if (amount < 10) return res.status(400).json({ error: 'Minimum withdrawal amount is $10' });
        if (amount > user.balance) return res.status(400).json({ error: 'Insufficient balance' });

        user.withdrawalRequests.push({
            id: Date.now(),
            userId: user._id,
            username: user.username,
            amount,
            bankName,
            accountNumber,
            accountHolder,
            ifscCode,
            status: 'pending',
            date: new Date().toLocaleString()
        });
        await user.save();
        res.json({ success: true, message: 'Withdrawal request submitted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/my-withdrawals', auth, async (req, res) => {
    const user = await User.findById(req.userId);
    res.json(user.withdrawalRequests || []);
});

// ============ ADMIN ROUTES ============
app.get('/api/admin/users', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const users = await User.find().select('-password');
    res.json(users);
});

app.post('/api/admin/kyc-status', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const { userId, verificationStatus } = req.body;
    await User.findByIdAndUpdate(userId, { verificationStatus });
    res.json({ success: true });
});

app.get('/api/admin/portal-states', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const states = await PortalState.find();
    res.json(states);
});

app.post('/api/admin/transfer-status', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const { userId, invoiceNo, status, reason } = req.body;
    const state = await PortalState.findOne({ userId: String(userId) });
    if (!state) return res.status(404).json({ error: 'Portal state not found' });

    const item = state.transfers.find(t => t.invoiceNo === invoiceNo);
    if (!item) return res.status(404).json({ error: 'Invoice not found' });

    item.status = status;
    item.reason = reason || (status === 'succeeded' ? 'Cleared by admin' : 'Declined by admin');
    state.markModified('transfers');
    state.updatedAt = new Date();
    await state.save();
    res.json({ success: true });
});

app.post('/api/admin/external-status', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const { userId, extId, status } = req.body;
    const state = await PortalState.findOne({ userId: String(userId) });
    if (!state) return res.status(404).json({ error: 'Portal state not found' });

    const item = state.externalAccounts.find(a => a.id === extId);
    if (!item) return res.status(404).json({ error: 'External account not found' });

    item.status = status;
    state.markModified('externalAccounts');
    state.updatedAt = new Date();
    await state.save();
    res.json({ success: true });
});

app.get('/api/admin/support/threads', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const [messages, users] = await Promise.all([
        SupportMessage.find().sort({ createdAt: 1 }),
        User.find({ role: 'user' }).select('_id username')
    ]);

    const byUsername = new Map(users.map(u => [u.username, String(u._id)]));
    const threads = {};

    for (const m of messages) {
        const canonicalKey = mongoose.Types.ObjectId.isValid(m.userId)
            ? String(m.userId)
            : (byUsername.get(m.userId) || byUsername.get(m.username) || String(m.userId));
        threads[canonicalKey] = threads[canonicalKey] || [];
        threads[canonicalKey].push({ ...m.toObject(), userId: canonicalKey });
    }
    res.json({ threads });
});

app.post('/api/admin/support/reply', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const rawTarget = String(req.body?.userId || '').trim();
    const text = String(req.body?.text || '').trim();
    if (!rawTarget || !text) return res.status(400).json({ error: 'userId and text required' });

    const targetUser = mongoose.Types.ObjectId.isValid(rawTarget)
        ? await User.findById(rawTarget)
        : await User.findOne({ username: rawTarget });

    if (!targetUser) return res.status(404).json({ error: 'Target user not found' });

    const canonicalUserId = String(targetUser._id);
    const msg = await SupportMessage.create({
        userId: canonicalUserId,
        username: targetUser.username,
        sender: 'admin',
        text,
        time: new Date().toLocaleString()
    });
    res.json({ success: true, message: msg });
});

app.get('/api/admin/sessions', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const sessions = await UserSession.find().populate('userId', 'username email');
    res.json(sessions);
});

app.delete('/api/admin/remove-session', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    await UserSession.findByIdAndDelete(req.body.sessionId);
    res.json({ success: true });
});

app.delete('/api/admin/clear-user-sessions', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    await UserSession.deleteMany({ userId: req.body.userId });
    res.json({ success: true });
});

app.post('/api/admin/create-user', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const { username, password, email, initialBalance } = req.body;
    const existing = await User.findOne({ username });
    if (existing) return res.status(400).json({ error: 'Username exists' });
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
        username, password: hashedPassword, email, balance: initialBalance || 50000, role: 'user', isActive: true
    });
    res.json({ success: true, user: newUser });
});

app.post('/api/admin/update-balance', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    await User.findByIdAndUpdate(req.body.userId, { balance: req.body.newBalance });
    res.json({ success: true });
});

app.post('/api/admin/add-funds', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const user = await User.findById(req.body.userId);
    user.balance += req.body.amount;
    await user.save();
    res.json({ success: true });
});

app.post('/api/admin/give-profit', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const users = await User.find({ role: 'user' });
    for (const user of users) {
        user.balance += user.balance * (req.body.percentage / 100);
        await user.save();
    }
    res.json({ success: true });
});

app.post('/api/admin/update-stock', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const stock = await Stock.findOne({ id: req.body.stockId });
    if (stock) {
        const oldPrice = stock.price;
        stock.price = req.body.newPrice;
        stock.change = Number(((req.body.newPrice - oldPrice) / oldPrice * 100).toFixed(1));
        await stock.save();
    }
    res.json({ success: true });
});

app.post('/api/admin/skyrocket', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const stock = await Stock.findOne({ id: req.body.stockId });
    if (stock) {
        const oldPrice = stock.price;
        stock.price = stock.price * 1.25;
        stock.change = Number(((stock.price - oldPrice) / oldPrice * 100).toFixed(1));
        await stock.save();
    }
    res.json({ success: true });
});

app.post('/api/admin/disable-user', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    await User.findByIdAndUpdate(req.body.userId, { isActive: req.body.isActive });
    res.json({ success: true });
});

app.post('/api/admin/change-password', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const hashedPassword = await bcrypt.hash(req.body.newPassword, 10);
    await User.findByIdAndUpdate(req.body.userId, { password: hashedPassword });
    res.json({ success: true });
});

app.get('/api/admin/withdrawals', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const users = await User.find({ role: 'user' });
    const allWithdrawals = [];
    for (const user of users) {
        if (user.withdrawalRequests?.length) allWithdrawals.push(...user.withdrawalRequests);
    }
    allWithdrawals.sort((a, b) => b.id - a.id);
    res.json(allWithdrawals);
});

app.post('/api/admin/approve-withdrawal', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const { withdrawalId } = req.body;
    const user = await User.findOne({ 'withdrawalRequests.id': withdrawalId });
    if (!user) return res.status(404).json({ error: 'Withdrawal not found' });
    const withdrawal = user.withdrawalRequests.find(w => w.id === withdrawalId);
    if (!withdrawal) return res.status(404).json({ error: 'Withdrawal not found' });

    withdrawal.status = 'approved';
    withdrawal.processedAt = new Date().toLocaleString();
    user.balance -= withdrawal.amount;
    user.transactions.unshift({
        date: new Date().toLocaleString(),
        type: 'WITHDRAWAL',
        stock: 'Cash',
        shares: '-',
        price: '-',
        total: -withdrawal.amount,
        status: 'approved'
    });
    await user.save();
    res.json({ success: true });
});

app.post('/api/admin/reject-withdrawal', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const { withdrawalId, reason } = req.body;
    const user = await User.findOne({ 'withdrawalRequests.id': withdrawalId });
    if (!user) return res.status(404).json({ error: 'Withdrawal not found' });
    const withdrawal = user.withdrawalRequests.find(w => w.id === withdrawalId);
    if (!withdrawal) return res.status(404).json({ error: 'Withdrawal not found' });

    withdrawal.status = 'rejected';
    withdrawal.rejectionReason = reason || 'No reason provided';
    withdrawal.processedAt = new Date().toLocaleString();
    await user.save();
    res.json({ success: true });
});

app.post('/api/admin/update-crypto-wallets', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const { btc, eth, usdt_trc20, usdt_erc20 } = req.body;
    await Setting.findOneAndUpdate(
        { key: 'crypto_wallets' },
        { key: 'crypto_wallets', value: { btc, eth: eth || usdt_erc20, usdt_trc20, usdt_erc20 }, updatedAt: new Date() },
        { upsert: true }
    );
    res.json({ success: true });
});

app.post('/api/admin/update-bank-info', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    await Setting.findOneAndUpdate(
        { key: 'bank_info' },
        { key: 'bank_info', value: req.body, updatedAt: new Date() },
        { upsert: true }
    );
    res.json({ success: true });
});

app.get('/api/admin/payment-settings', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const cryptoWallets = await Setting.findOne({ key: 'crypto_wallets' });
    const bankInfo = await Setting.findOne({ key: 'bank_info' });
    res.json({ crypto: cryptoWallets?.value || {}, bank: bankInfo?.value || {} });
});

app.get('/api/admin/profile', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    res.json({ username: req.user.username, email: req.user.email });
});

app.post('/api/admin/change-username', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const { newUsername } = req.body;
    const existing = await User.findOne({ username: newUsername });
    if (existing && existing._id.toString() !== req.userId) {
        return res.status(400).json({ error: 'Username already taken' });
    }
    await User.findByIdAndUpdate(req.userId, { username: newUsername });
    res.json({ success: true, newUsername });
});

app.post('/api/admin/change-password-self', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.userId);
    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) return res.status(400).json({ error: 'Current password is incorrect' });
    if (newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters' });
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await User.findByIdAndUpdate(req.userId, { password: hashedPassword });
    res.json({ success: true });
});

// HTML Routes
app.get('/login.html', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/admin.html', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('/dashboard.html', (req, res) => res.sendFile(path.join(__dirname, 'public', 'dashboard.html')));
app.get('/', (req, res) => res.redirect('/login.html'));
app.get('/api/health', (req, res) => res.json({ status: 'alive', timestamp: new Date() }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
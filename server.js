const express = require('express');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// In-memory storage
const vouchers = new Map();
const transactions = new Map();

// Package configurations
const packages = {
    trial: { name: 'FREE TRIAL', price: 0, duration: '15 Minutes', free: true },
    guest: { name: 'GUEST', price: 800, duration: '12 Hours', free: false },
    bronze: { name: 'BRONZE', price: 1500, duration: '24 Hours', free: false },
    silver: { name: 'SILVER', price: 8000, duration: '7 Days', free: false },
    gold: { name: 'GOLD', price: 30000, duration: '30 Days', free: false }
};

// Generate secure voucher
function generateVoucher() {
    const prefix = 'NEXUS';
    const random = crypto.randomBytes(8).toString('hex').toUpperCase();
    const checksum = crypto.createHash('sha256').update(prefix + random).digest('hex').substring(0, 6);
    return `${prefix}-${random}-${checksum}`;
}

// API: Activate free trial
app.post('/api/activate-trial', (req, res) => {
    const voucher = generateVoucher();
    const expiresAt = Date.now() + (15 * 60 * 1000);
    vouchers.set(voucher, { package: 'trial', expiresAt, used: false, createdAt: Date.now() });
    res.json({ success: true, voucher });
});

// API: Initiate purchase
app.post('/api/initiate-purchase', (req, res) => {
    const { packageId } = req.body;
    if (!packages[packageId]) return res.json({ success: false, error: 'Invalid package' });
    res.json({ success: true, package: packages[packageId] });
});

// API: Process payment
app.post('/api/process-payment', async (req, res) => {
    const { packageId, phone, network } = req.body;
    
    if (!packages[packageId]) return res.json({ success: false, error: 'Invalid package' });
    if (!phone || !/^\d{10}$/.test(phone)) return res.json({ success: false, error: 'Invalid phone number' });
    
    const pkg = packages[packageId];
    const transactionId = crypto.randomBytes(16).toString('hex');
    
    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const voucher = generateVoucher();
    let durationMs = 0;
    switch(packageId) {
        case 'guest': durationMs = 12 * 60 * 60 * 1000; break;
        case 'bronze': durationMs = 24 * 60 * 60 * 1000; break;
        case 'silver': durationMs = 7 * 24 * 60 * 60 * 1000; break;
        case 'gold': durationMs = 30 * 24 * 60 * 60 * 1000; break;
        default: durationMs = 15 * 60 * 1000;
    }
    
    const expiresAt = Date.now() + durationMs;
    vouchers.set(voucher, { package: packageId, expiresAt, used: false, phone, transactionId, createdAt: Date.now() });
    transactions.set(transactionId, { phone, package: packageId, amount: pkg.price, network, status: 'completed', timestamp: Date.now() });
    
    console.log(`✅ Voucher ${voucher} generated for ${phone} (${network})`);
    
    res.json({ success: true, voucher, transactionId });
});

// API: Validate voucher
app.post('/api/validate-voucher', (req, res) => {
    const { voucher } = req.body;
    const record = vouchers.get(voucher);
    
    if (!record) return res.json({ success: false, error: 'Voucher not found' });
    if (record.used) return res.json({ success: false, error: 'Voucher already used' });
    if (Date.now() > record.expiresAt) return res.json({ success: false, error: 'Voucher expired' });
    
    record.used = true;
    vouchers.set(voucher, record);
    
    res.json({ success: true, package: record.package });
});

// Admin stats
app.get('/api/admin/stats', (req, res) => {
    res.json({ 
        totalVouchers: vouchers.size,
        activeVouchers: Array.from(vouchers.values()).filter(v => !v.used && Date.now() < v.expiresAt).length,
        totalRevenue: Array.from(transactions.values()).reduce((sum, t) => sum + (packages[t.package]?.price || 0), 0)
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🔒 Server running on port ${PORT}`));

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('script.js', 'utf8');
const context = { console: { log() {}, warn() {}, groupCollapsed() {}, table() {}, groupEnd() {} }, Date, lastWageAuditSignature: '' };
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('function weeklyRepayment'), source.indexOf('class CostProjectorApp')), context);
vm.runInContext(`
function validDate(v) { return !!v && !isNaN(new Date(v)); }
function dateOnly(v) { return new Date(v); }
function inputDate(v) { return v.toISOString().slice(0,10); }
function weekStartOf(v) { const d = new Date(v); d.setUTCDate(d.getUTCDate() - (d.getUTCDay()+3)%7); return inputDate(d); }
function inRange(d,a,b) { return d >= new Date(a) && d <= new Date(b); }
function isDateInWeek(d,w) { return new Date(d) >= w && new Date(d) < new Date(+w + 7*86400000); }
`, context);
const settings = { loanStartDate: '2028-09-07', loanAmount: 400000, loanTerm: 1, interestRate: 5 };
const data = { deposits: [], earnings: [{ fromDate: '2028-01-01', toDate: '2030-01-01', weeklyWage: 10000, weeklySpend: 0 }], rentals: [], fixedCosts: [], loanInputs: [], purchases: [] };
const base = context.runForecast(settings, data).weeklyResults;
const available = context.calculateRedraw(400000,5,1,1,base[0].loanBalance);
assert(available > 0);
const purchase = base[0].offsetBalance + 10000 - base[1].repayment + available + 2000;
data.purchases = [{ date: '2028-09-14', includeFlag: 1, amount: purchase }];
const rows = context.runForecast(settings, data).weeklyResults;
assert(Math.abs(rows[1].redrawUsed - available) < 1e-7);
assert(Math.abs(rows[1].unfunded - 2000) < 1e-7);
assert.equal(rows[1].offsetBalance, 0);
assert(Math.abs(rows[1].fundingGap - available - 2000) < 1e-7);
assert.equal(rows[1].fundingGap, rows[1].redrawUsed + rows[1].unfunded);
assert(Math.abs(rows[1].interest - (rows[0].loanBalance + available)*.05/52) < 1e-7);
assert.equal(rows[2].unfunded, 0);
data.purchases[0].amount -= 2000 + available / 2;
const funded = context.runForecast(settings, data).weeklyResults[1];
assert.equal(funded.unfunded, 0);
assert.equal(funded.fundingGap, funded.redrawUsed);
assert(funded.redrawUsed > 0 && funded.redrawUsed < available);
vm.runInContext(source.slice(source.indexOf('class CostProjectorApp'), source.indexOf('new CostProjectorApp().start()')) + '\nthis.App = CostProjectorApp;', context);
const calls = [];
const row = {};
context.document = { querySelectorAll() { return [row]; } };
context.localStorage = { setItem(key, value) { calls.push('export'); assert.equal(JSON.parse(value)[0].purchases, 0); } };
context.window = { open() { calls.push('open'); } };
const app = new context.App();
app.forecast = { weeklyResults: [{ purchases: 67000 }] };
app.readRow = value => { assert.equal(value, row); calls.push('read'); };
app.refresh = () => { calls.push('calculate'); app.forecast = { weeklyResults: [{ purchases: 0 }] }; };
app.data = { earnings: [] };
app.openForecastReport();
assert.deepEqual(calls, ['read', 'calculate', 'export', 'open']);
console.log('Forecast and report refresh assertions passed');

'use strict';
// (v7.95 / 9.7.930) A Gubagoo lead page (https://dealer.gubagoo.com/l/<token>) in the markup the live page uses -- Gubagoo's lead
// notice as a web page: a <title> of "<type> - Sales Lead #<n>", the contact block, an optional "Deal notes" block whose lines are
// split by <br />, and the section headings as short gray <div>s. Placeholder data only: no real customer, figure, VIN or stock.
const URL_ = 'https://dealer.gubagoo.com/l/0a1b2c3d4e5f60718293a4b5c6d7e8f9TESTtokenAAAA==';
const HEAD = (s) => '<div style="font-size: 15px; color: #7f838b; padding-bottom: 10px; border-bottom: 1px solid #e1dcd5;">' + s + '</div>';
function dealBlock(lines) {
  return '<table width="100%" class="table"><tr><td class="block-item" style="padding: 20px; background: #f9f8f4;">'
    + '<div style="border-bottom: 1px solid #e1dcd5; padding-bottom: 15px; font-size: 15px; color: #7f838b;">Deal notes</div>'
    + '<div height="15" style="height:15px;">&nbsp;</div><div><div style="font-size: 15px; font-style: oblique; color: #3a3e47;">Virtual Retailing Deal: </div>'
    + '<a style="font-size: 15px;" target="_blank" href="https://app.gubagoo.com/deals/100001/00000000-0000-0000-0000-000000000000">https://app.gubagoo.com/deals/100001/00000000-0000-0000-0000-000000000000</a>'
    + '<div style="font-size: 15px; font-style: oblique; color: #3a3e47;"> <br /> ' + lines.join('<br /> ') + '</div></div></td></tr></table>';
}
// The shapes seen: a full Virtual Retailing deal, and a lead whose shopper did nothing (no Deal notes block at all).
const VR_DEAL = ['Customer is online', '', 'Opened VR From ', 'button (VDP page)', 'Dropped off on Review page', '', 'Payment: $512.34/month (Finance); ',
  'Term: 72 mo; ', 'Down Payment: $1000; ', 'Credit Score: 700-719; ', 'APR: %6.9; ', 'Lender: Test Lender; ', "Driver's License: No", 'Insurance Docs: No',
  'Vehicle Registration: No', 'Credit App: Not Started', '', 'Trade-In Vehicle: 2015 Test Make Sedan TESTVIN0000000001', 'Mileage: 100,000 mi',
  'Trade-In Value: $5,000 (Average value)'];
function page(o) {
  o = o || {};
  const type = o.type || 'Other';
  return '<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.0 Transitional//EN"><html lang="en"><head><title>' + type + ' - Sales Lead #10001</title></head><body>'
    + '<table><tr><td><div style="font-size: 20px; font-weight: bold;"> Gubagoo </div><div style="font-size: 14px;">' + type + ' - Sales Lead #10001 &#8226; Dec 15, 2026 10:18 AM</div></td></tr></table>'
    + '<table><tr><td><div style="font-size: 13px; color: #a4a8bb;">Test Store</div></td><td><div style="font-size: 13px; color: #a4a8bb;">Virtual Retailing</div></td></tr>'
    + '<tr><td><div> You have a <span style="color: #1db97b;">' + type + ' - Sales Lead</span><span> #10001</span></div></td></tr></table>'
    + '<div>Returning Visitor &#8226; 2 Visits &#8226; Behavioral Score 0/10</div>'
    + '<div style="font-size: 20px; font-weight: bold; color: #3a3e47; line-height: 25px;"> Test Buyer </div><div style="font-size: 15px; color: #3a3e47;"> Test Town, 12345 </div>'
    + '<a href="tel:5550100199"> 555-010-0199</a><a href="mailto:test@example.com"> test@example.com </a>'
    + (o.deal ? dealBlock(o.deal) : '')
    + (o.deal ? '<table><tr><td>' + HEAD('Vehicle of interest') + '<div>new, 2027 Test Make Model — Stock# K0001— Vin# TESTVIN0000000002</div></td></tr></table>' : '')
    + '<table><tr><td style="border: solid 1px #dedede;">' + HEAD('Clickpath') + '<table class="table table-footer"> </table></td></tr></table>'
    + '<div>&copy; Gubagoo inc.</div><div>Legal Disclaimer: placeholder.</div></body></html>';
}
module.exports = { URL: URL_, VR_DEAL, page };

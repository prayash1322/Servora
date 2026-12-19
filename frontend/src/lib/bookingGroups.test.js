import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bookingGroups} from './bookingGroups.js'

const cart = ['ac','fan','tap'].map((_id,i)=>({
  _id,checkoutId:'tap',checkoutTotal:1494,totalAmount:[698,448,348][i],
  status:'pending_payment',paymentStatus:'unpaid',slotDate:'2026-12-15',slotTime:'10:00 am'
}))
test('one payment group and a stable leader across refreshes and reordered responses',()=>{
  for (const rows of [cart,[...cart].reverse(),cart]) {
    const groups = bookingGroups(rows)
    assert.equal(groups.length,1)
    assert.equal(groups[0].booking._id,'tap')
    assert.equal(groups[0].lines.reduce((sum,s)=>sum+s.totalAmount,0),1494)
    assert.equal(groups[0].key,'checkout:tap')
  }
})
test('separate checkouts stay separate even with the same time, and paid jobs remain individually accessible',()=>{
  assert.equal(bookingGroups([...cart,{...cart[0],_id:'other',checkoutId:'other'}]).length,2)
  assert.equal(bookingGroups(cart.map(item=>({...item,status:'paid',paymentStatus:'paid'}))).length,3)
})

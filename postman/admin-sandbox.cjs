// Run in a separate Node process with newman on NODE_PATH. No .env, MongoDB or external calls.
const { randomBytes } = require('node:crypto')
const { once } = require('node:events')
const { generateSecret, generateSync } = require('otplib')
const newman = require('newman')
const password = randomBytes(20).toString('hex')
const secret = generateSecret()
Object.assign(process.env, {
  NODE_ENV:'development', SUPER_ADMIN_EMAIL:'admin@servora.test',
  SUPER_ADMIN_PASSWORD_HASH:require('bcryptjs').hashSync(password, 6),
  SUPER_ADMIN_TOTP_SECRET:secret, BOOKING_OTP_SECRET:randomBytes(32).toString('hex'),
})

const model = name => require('../backend/src/models/'+name)
const id = n => String(n).padStart(24,'0')
const applicants = [1,2].map(n=>({_id:id(n),verificationStatus:'pending'}))
const docs = [{_id:id(3),providerId:id(1),documentType:'pan',verificationStatus:'pending'}]
const job = {_id:id(4),status:'paid',paymentStatus:'paid',slotDate:'2030-01-01'}
function fixture(name, rows=[]) {
  const M = model(name)
  const query = data => ({
    sort(){return this}, select(){return this}, populate(){return this}, limit(){return this},
    lean:async()=>data, then:resolve=>resolve(data),
  })
  const matches = filter => row => Object.entries(filter).every(([k,v])=>v==null ? row[k]==null : row[k]===v)
  M.find = (filter={}) => query(rows.filter(matches(filter)))
  M.findOne = filter => query(rows.find(matches(filter)))
  M.findById = _id => M.findOne({_id})
  M.countDocuments = async filter => rows.filter(matches(filter)).length
  M.aggregate = async()=>[]
  M.exists = async filter => filter.$or ? false : rows.some(matches(filter))
  M.create = async input => {
    const row = new M(input).toObject()
    rows.push(row)
    return row
  }
  M.findOneAndUpdate = (filter,change) => {
    const row = rows.find(matches(filter))
    if(row) Object.assign(row,change.$set)
    return query(row)
  }
  M.updateOne = async (...args)=>({matchedCount:Number(Boolean(await M.findOneAndUpdate(...args)))})
}
for(const name of ['AdminSession','Category','Service','Offer','Payment','User']) fixture(name)
fixture('Provider',applicants)
fixture('KycDocument',docs)
fixture('Booking',[job])
require('../backend/src/services/resend.service').sendBookingEmail = async()=> 'simulated'
require('../backend/src/services/imagekit.service').createImageKitService = ()=>({
  readPrivate:async()=>({mime:'application/pdf',bytes:Buffer.from('%PDF-1.7')})
})
const app = require('../backend/src/app')
const base = require('./Servora-Admin.postman_collection.json')
const items = []
function add(method,path,status=200,body,check) {
  const exec = ['pm.test("Expected '+status+'", () => pm.response.to.have.status('+status+'))']
  if(check) exec.push('pm.test("Response data", () => { const data = pm.response.json(); '+check+' })')
  items.push({name:method+' '+path,request:{
    method,url:'{{baseUrl}}/admin/'+path,
    ...(body && {header:[{key:'Content-Type',value:'application/json'}],body:{mode:'raw',raw:JSON.stringify(body)}})
  },event:[{listen:'test',script:{type:'text/javascript',exec}}]})
}
async function run() {
  const server = app.listen(0,'127.0.0.1')
  await once(server,'listening')
  try {
    const api = 'http://127.0.0.1:'+server.address().port+'/api'
    const vars = {baseUrl:api, adminEmail:process.env.SUPER_ADMIN_EMAIL,adminPassword:password,totpCode:generateSync({secret})}
    items.push(...base.item.slice(0,2))
    add('GET','overview')
    add('POST','catalog/categories',201,{name:'Electrical',slug:'electrical'})
    add('POST','catalog/services',201,{id:'fan',slug:'fan',title:'Ceiling fan',categorySlug:'electrical',
      description:'Install ceiling fan',basePrice:399,inspectionFee:0,warrantyDays:30,estimatedMins:60})
    for(const isActive of [false,true]) {
      add('PATCH','catalog/services/fan/status',200,{isActive})
      const basePrice = isActive ? 425 : 350
      add('PATCH','catalog/services/fan/pricing',200,{basePrice,inspectionFee:49})
      add('PATCH','catalog/services/fan/pricing',400,{basePrice:-1,inspectionFee:0})
      add('GET','catalog/services',200,null,'pm.expect(data.services[0]).to.include('+JSON.stringify({isActive,basePrice,inspectionFee:49})+')')
    }
    add('POST','catalog/offers',201,{code:'HOME10',title:'Home care',serviceId:'fan',enabled:true,
      percent:10,limit:5,startsAt:new Date().toISOString(),endsAt:new Date(Date.now()+86400000).toISOString()})
    add('POST','catalog/offers/status',200,{code:'HOME10',enabled:false})
    add('GET','catalog/offers',200,null,'pm.expect(data.offers[0].enabled).to.equal(false)')
    add('GET','providers')
    const p='providers/'+id(1)
    const doc=p+'/documents/'+id(3)
    add('GET',p+'/documents')
    add('GET',doc+'/content')
    add('PATCH',p+'/approve',409,{reason:'Incomplete review'})
    add('PATCH',doc,200,{decision:'approve',reason:'Document checked'})
    add('PATCH',p+'/approve',200,{reason:'Review complete'},'pm.expect(data.provider.isVerified).to.equal(true)')
    add('PATCH','providers/'+id(2)+'/reject',200,{reason:'Document missing'})
    add('PATCH','bookings/'+id(4)+'/assign',200,{providerId:id(1)},'pm.expect(data.booking.status).to.equal("assigned")')
    items.push(base.item.at(-1))
    add('GET','auth/me',401)
    const result = await new Promise((resolve,reject)=>newman.run({
      collection:{...base,item:items},envVar:Object.entries(vars).map(([key,value])=>({key,value})),
      reporters:[],timeout:45000,
    },(err,report)=>err?reject(err):resolve(report)))
    const {executions,failures}=result.run
    executions.forEach(({item,response})=>console.log(item.name,response?.code))
    if(failures.length || executions.length!==items.length || executions[0].response?.code!==200 ||
      executions[1].response?.code!==200 || executions.at(-2).response?.code!==204) process.exitCode=1
    console.log(executions.length,'requests,',failures.length,'failures')
  } finally { server.close() }
}
run().catch(error=>{console.error(error.message);process.exitCode=1})

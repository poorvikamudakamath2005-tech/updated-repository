require('dotenv').config();
const express=require('express'),nodemailer=require('nodemailer'),crypto=require('crypto'),path=require('path');
const {BREVO_API_KEY,MAIL_FROM_EMAIL,MAIL_FROM_NAME='SkillBridge',SMTP_HOST,SMTP_PORT,SMTP_USER,SMTP_PASS,MAIL_FROM,PORT=3000}=process.env;
const SECRET=process.env.OTP_SECRET||crypto.randomBytes(16).toString('hex');
const app=express();app.set('trust proxy',1);
app.use(express.json({limit:'10kb'}));app.use(express.static(path.join(__dirname,'public')));
const smtp=SMTP_HOST?nodemailer.createTransport({host:SMTP_HOST,port:+SMTP_PORT||587,secure:+SMTP_PORT===465,auth:{user:SMTP_USER,pass:SMTP_PASS}}):null;
// Brevo HTTP API (port 443) works on free hosts that block SMTP; SMTP is the fallback.
async function send(to,subject,text,html){
 if(BREVO_API_KEY){
  const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':BREVO_API_KEY,'content-type':'application/json',accept:'application/json'},body:JSON.stringify({sender:{name:MAIL_FROM_NAME,email:MAIL_FROM_EMAIL},to:[{email:to}],subject,textContent:text,htmlContent:html})});
  if(!r.ok)throw new Error('Brevo '+r.status+': '+(await r.text()).slice(0,200));return}
 if(!smtp)throw new Error('No email provider configured');
 await smtp.sendMail({from:MAIL_FROM||SMTP_USER,to,subject,text,html})}
const store=new Map(),hits=new Map();
const hash=(e,c)=>crypto.createHmac('sha256',SECRET).update(e+':'+c).digest('hex');
const valid=e=>typeof e==='string'&&e.length<255&&/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(e);
const tooMany=ip=>{const n=Date.now(),a=(hits.get(ip)||[]).filter(t=>n-t<6e5);a.push(n);hits.set(ip,a);return a.length>20};
setInterval(()=>{const n=Date.now();for(const[k,v]of store)if(n>v.exp)store.delete(k)},6e4);
app.get('/health',(q,r)=>r.json({ok:true,provider:BREVO_API_KEY?'brevo-api':smtp?'smtp':'none'}));
app.post('/api/otp/send',async(req,res)=>{
 const email=String(req.body.email||'').toLowerCase().trim();
 if(!valid(email))return res.status(400).json({error:'Enter a valid email address.'});
 if(tooMany(req.ip))return res.status(429).json({error:'Too many requests. Try again in a few minutes.'});
 const old=store.get(email);
 if(old&&Date.now()-old.sent<3e4)return res.status(429).json({error:'Please wait 30 seconds before resending.'});
 const code=String(crypto.randomInt(100000,1000000));
 try{await send(email,'Your SkillBridge OTP',`Your SkillBridge OTP is ${code}. It is valid for 5 minutes. If you did not request it, ignore this email.`,
  `<div style="font-family:Arial,sans-serif"><h2>SkillBridge</h2><p>Your one-time password is</p><p style="font-size:30px;letter-spacing:6px;font-weight:bold">${code}</p><p>It is valid for 5 minutes. If you did not request it, ignore this email.</p></div>`);
 }catch(e){console.error('Mail error:',e.message);return res.status(502).json({error:'Could not send the email. Check the server email settings.'})}
 store.set(email,{h:hash(email,code),exp:Date.now()+3e5,tries:0,sent:Date.now()});
 res.json({ok:true})});
app.post('/api/otp/verify',(req,res)=>{
 const email=String(req.body.email||'').toLowerCase().trim(),code=String(req.body.code||''),r=store.get(email);
 if(!r||Date.now()>r.exp)return res.status(400).json({error:'OTP expired. Please resend.'});
 if(++r.tries>5){store.delete(email);return res.status(429).json({error:'Too many attempts. Request a new OTP.'})}
 const a=Buffer.from(hash(email,code)),b=Buffer.from(r.h);
 if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(400).json({error:'Wrong OTP.'});
 store.delete(email);res.json({ok:true})});
app.listen(PORT,()=>console.log('SkillBridge running on port '+PORT));

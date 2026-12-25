/* MeshCore Open MCOimg v4 decoder (MIT, see LICENSE and NOTICE.md), compiled to JavaScript by tools/mcoimg-v4/build.sh from zjs81/meshcore-open@57c07f5c3ea315882a41f05419d0b6f121810cff */
(function dartProgram(){function copyProperties(a,b){var s=Object.keys(a)
for(var r=0;r<s.length;r++){var q=s[r]
b[q]=a[q]}}function mixinPropertiesHard(a,b){var s=Object.keys(a)
for(var r=0;r<s.length;r++){var q=s[r]
if(!b.hasOwnProperty(q)){b[q]=a[q]}}}function mixinPropertiesEasy(a,b){Object.assign(b,a)}var z=function(){var s=function(){}
s.prototype={p:{}}
var r=new s()
if(!(Object.getPrototypeOf(r)&&Object.getPrototypeOf(r).p===s.prototype.p))return false
try{if(typeof navigator!="undefined"&&typeof navigator.userAgent=="string"&&navigator.userAgent.indexOf("Chrome/")>=0)return true
if(typeof version=="function"&&version.length==0){var q=version()
if(/^\d+\.\d+\.\d+\.\d+$/.test(q))return true}}catch(p){}return false}()
function inherit(a,b){a.prototype.constructor=a
a.prototype["$i"+a.name]=a
if(b!=null){if(z){Object.setPrototypeOf(a.prototype,b.prototype)
return}var s=Object.create(b.prototype)
copyProperties(a.prototype,s)
a.prototype=s}}function inheritMany(a,b){for(var s=0;s<b.length;s++){inherit(b[s],a)}}function mixinEasy(a,b){mixinPropertiesEasy(b.prototype,a.prototype)
a.prototype.constructor=a}function mixinHard(a,b){mixinPropertiesHard(b.prototype,a.prototype)
a.prototype.constructor=a}function lazy(a,b,c,d){var s=a
a[b]=s
a[c]=function(){if(a[b]===s){a[b]=d()}a[c]=function(){return this[b]}
return a[b]}}function lazyFinal(a,b,c,d){var s=a
a[b]=s
a[c]=function(){if(a[b]===s){var r=d()
if(a[b]!==s){A.qF(b)}a[b]=r}var q=a[b]
a[c]=function(){return q}
return q}}function makeConstList(a,b){if(b!=null)A.c(a,b)
a.$flags=7
return a}function convertToFastObject(a){function t(){}t.prototype=a
new t()
return a}function convertAllToFastObject(a){for(var s=0;s<a.length;++s){convertToFastObject(a[s])}}var y=0
function instanceTearOffGetter(a,b){var s=null
return a?function(c){if(s===null)s=A.k6(b)
return new s(c,this)}:function(){if(s===null)s=A.k6(b)
return new s(this,null)}}function staticTearOffGetter(a){var s=null
return function(){if(s===null)s=A.k6(a).prototype
return s}}var x=0
function tearOffParameters(a,b,c,d,e,f,g,h,i,j){if(typeof h=="number"){h+=x}return{co:a,iS:b,iI:c,rC:d,dV:e,cs:f,fs:g,fT:h,aI:i||0,nDA:j}}function installStaticTearOff(a,b,c,d,e,f,g,h){var s=tearOffParameters(a,true,false,c,d,e,f,g,h,false)
var r=staticTearOffGetter(s)
a[b]=r}function installInstanceTearOff(a,b,c,d,e,f,g,h,i,j){c=!!c
var s=tearOffParameters(a,false,c,d,e,f,g,h,i,!!j)
var r=instanceTearOffGetter(c,s)
a[b]=r}function setOrUpdateInterceptorsByTag(a){var s=v.interceptorsByTag
if(!s){v.interceptorsByTag=a
return}copyProperties(a,s)}function setOrUpdateLeafTags(a){var s=v.leafTags
if(!s){v.leafTags=a
return}copyProperties(a,s)}function updateTypes(a){var s=v.types
var r=s.length
s.push.apply(s,a)
return r}function updateHolder(a,b){copyProperties(b,a)
return a}var hunkHelpers=function(){var s=function(a,b,c,d,e){return function(f,g,h,i){return installInstanceTearOff(f,g,a,b,c,d,[h],i,e,false)}},r=function(a,b,c,d){return function(e,f,g,h){return installStaticTearOff(e,f,a,b,c,[g],h,d)}}
return{inherit:inherit,inheritMany:inheritMany,mixin:mixinEasy,mixinHard:mixinHard,installStaticTearOff:installStaticTearOff,installInstanceTearOff:installInstanceTearOff,_instance_0u:s(0,0,null,["$0"],0),_instance_1u:s(0,1,null,["$1"],0),_instance_2u:s(0,2,null,["$2"],0),_instance_0i:s(1,0,null,["$0"],0),_instance_1i:s(1,1,null,["$1"],0),_instance_2i:s(1,2,null,["$2"],0),_static_0:r(0,null,["$0"],0),_static_1:r(1,null,["$1"],0),_static_2:r(2,null,["$2"],0),makeConstList:makeConstList,lazy:lazy,lazyFinal:lazyFinal,updateHolder:updateHolder,convertToFastObject:convertToFastObject,updateTypes:updateTypes,setOrUpdateInterceptorsByTag:setOrUpdateInterceptorsByTag,setOrUpdateLeafTags:setOrUpdateLeafTags}}()
function initializeDeferredHunk(a){x=v.types.length
a(hunkHelpers,v,w,$)}var J={
ka(a,b,c,d){return{i:a,p:b,e:c,x:d}},
ja(a){var s,r,q,p,o,n="_$dart_js",m=a[v.dispatchPropertyName]
if(m==null)if($.k8==null){A.qs()
m=a[v.dispatchPropertyName]}if(m!=null){s=m.p
if(!1===s)return m.i
if(!0===s)return a
r=Object.getPrototypeOf(a)
if(s===r)return m.i
if(m.e===r)throw A.b(A.lA("Return interceptor for "+A.F(s(a,m))))}q=a.constructor
if(q==null)p=null
else{o=$.iC
if(o==null)o=$.iC=A.j9(n)
p=q[o]}if(p!=null)return p
p=A.qx(a)
if(p!=null)return p
if(typeof a=="function")return B.me
s=Object.getPrototypeOf(a)
if(s==null)return B.cS
if(s===Object.prototype)return B.cS
if(typeof q=="function"){o=$.iC
if(o==null)o=$.iC=A.j9(n)
Object.defineProperty(q,o,{value:B.b4,enumerable:false,writable:true,configurable:true})
return B.b4}return B.b4},
kr(a,b){if(a<0||a>4294967295)throw A.b(A.at(a,0,4294967295,"length",null))
return J.ks(new Array(a),b)},
jn(a,b){if(a<0||a>4294967295)throw A.b(A.at(a,0,4294967295,"length",null))
return J.ks(new Array(a),b)},
jo(a,b){if(a<0)throw A.b(A.aR("Length must be a non-negative integer: "+a))
return A.c(new Array(a),b.j("o<0>"))},
cy(a,b){if(a<0)throw A.b(A.aR("Length must be a non-negative integer: "+a))
return A.c(new Array(a),b.j("o<0>"))},
ks(a,b){var s=A.c(a,b.j("o<0>"))
s.$flags=1
return s},
n7(a,b){var s=t.gc
return J.mN(s.a(a),s.a(b))},
n8(a){if(a<256)switch(a){case 9:case 10:case 11:case 12:case 13:case 32:case 133:case 160:return!0
default:return!1}switch(a){case 5760:case 8192:case 8193:case 8194:case 8195:case 8196:case 8197:case 8198:case 8199:case 8200:case 8201:case 8202:case 8232:case 8233:case 8239:case 8287:case 12288:case 65279:return!0
default:return!1}},
n9(a,b){var s,r
for(s=a.length;b<s;){r=a.charCodeAt(b)
if(r!==32&&r!==13&&!J.n8(r))break;++b}return b},
c2(a){if(typeof a=="number"){if(Math.floor(a)==a)return J.cz.prototype
return J.d8.prototype}if(typeof a=="string")return J.c8.prototype
if(a==null)return J.d7.prototype
if(typeof a=="boolean")return J.eo.prototype
if(Array.isArray(a))return J.o.prototype
if(typeof a!="object"){if(typeof a=="function")return J.bp.prototype
if(typeof a=="symbol")return J.cC.prototype
if(typeof a=="bigint")return J.cB.prototype
return a}if(a instanceof A.D)return a
return J.ja(a)},
v(a){if(typeof a=="string")return J.c8.prototype
if(a==null)return a
if(Array.isArray(a))return J.o.prototype
if(typeof a!="object"){if(typeof a=="function")return J.bp.prototype
if(typeof a=="symbol")return J.cC.prototype
if(typeof a=="bigint")return J.cB.prototype
return a}if(a instanceof A.D)return a
return J.ja(a)},
bf(a){if(a==null)return a
if(Array.isArray(a))return J.o.prototype
if(typeof a!="object"){if(typeof a=="function")return J.bp.prototype
if(typeof a=="symbol")return J.cC.prototype
if(typeof a=="bigint")return J.cB.prototype
return a}if(a instanceof A.D)return a
return J.ja(a)},
qn(a){if(typeof a=="number"){if(Math.floor(a)==a)return J.cz.prototype
return J.d8.prototype}if(a==null)return a
if(!(a instanceof A.D))return J.ch.prototype
return a},
qo(a){if(typeof a=="number")return J.cA.prototype
if(typeof a=="string")return J.c8.prototype
if(a==null)return a
if(!(a instanceof A.D))return J.ch.prototype
return a},
qp(a){if(a==null)return a
if(typeof a!="object"){if(typeof a=="function")return J.bp.prototype
if(typeof a=="symbol")return J.cC.prototype
if(typeof a=="bigint")return J.cB.prototype
return a}if(a instanceof A.D)return a
return J.ja(a)},
ah(a,b){if(a==null)return b==null
if(typeof a!="object")return b!=null&&a===b
return J.c2(a).H(a,b)},
e8(a,b){if(typeof b==="number")if(Array.isArray(a)||typeof a=="string"||A.qw(a,a[v.dispatchPropertyName]))if(b>>>0===b&&b<a.length)return a[b]
return J.v(a).l(a,b)},
cZ(a,b,c){return J.bf(a).n(a,b,c)},
mL(a,b){return J.bf(a).C(a,b)},
mM(a,b,c){return J.qp(a).cr(a,b,c)},
mN(a,b){return J.qo(a).B(a,b)},
kf(a,b){return J.bf(a).W(a,b)},
mO(a,b,c,d){return J.bf(a).an(a,b,c,d)},
bm(a){return J.qn(a).gv(a)},
U(a){return J.c2(a).gL(a)},
mP(a){return J.v(a).gK(a)},
ao(a){return J.bf(a).gD(a)},
J(a){return J.v(a).gm(a)},
mQ(a){return J.c2(a).gac(a)},
mR(a,b){return J.bf(a).aS(a,b)},
c3(a,b,c){return J.bf(a).aC(a,b,c)},
mS(a,b){return J.bf(a).ak(a,b)},
mT(a,b){return J.bf(a).aX(a,b)},
e9(a){return J.c2(a).q(a)},
em:function em(){},
eo:function eo(){},
d7:function d7(){},
d9:function d9(){},
bE:function bE(){},
eG:function eG(){},
ch:function ch(){},
bp:function bp(){},
cB:function cB(){},
cC:function cC(){},
o:function o(a){this.$ti=a},
en:function en(){},
f9:function f9(a){this.$ti=a},
c4:function c4(a,b,c){var _=this
_.a=a
_.b=b
_.c=0
_.d=null
_.$ti=c},
cA:function cA(){},
cz:function cz(){},
d8:function d8(){},
c8:function c8(){}},A={jp:function jp(){},
ku(a){return new A.c9("Field '"+a+"' has been assigned during initialization.")},
kv(a){return new A.c9("Local '"+a+"' has not been initialized.")},
a9(a,b){a=a+b&536870911
a=a+((a&524287)<<10)&536870911
return a^a>>>6},
dA(a){a=a+((a&67108863)<<3)&536870911
a^=a>>>11
return a+((a&16383)<<15)&536870911},
c0(a,b,c){return a},
k9(a){var s,r
for(s=$.aQ.length,r=0;r<s;++r)if(a===$.aQ[r])return!0
return!1},
X(a,b,c,d){A.bu(b,"start")
if(c!=null){A.bu(c,"end")
if(b>c)A.k(A.at(b,0,c,"start",null))}return new A.bi(a,b,c,d.j("bi<0>"))},
p1(a,b,c){var s="count"
if(t.gw.b(a)){A.kh(b,s,t.S)
A.bu(b,s)
return new A.d3(a,b,c.j("d3<0>"))}A.kh(b,s,t.S)
A.bu(b,s)
return new A.cf(a,b,c.j("cf<0>"))},
bo(){return new A.cM("No element")},
n5(){return new A.cM("Too many elements")},
c9:function c9(a){this.a=a},
d_:function d_(a){this.a=a},
it:function it(){},
G:function G(){},
p:function p(){},
bi:function bi(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.$ti=d},
P:function P(a,b,c){var _=this
_.a=a
_.b=b
_.c=0
_.d=null
_.$ti=c},
r:function r(a,b,c){this.a=a
this.b=b
this.$ti=c},
a3:function a3(a,b,c){this.a=a
this.b=b
this.$ti=c},
bx:function bx(a,b,c){this.a=a
this.b=b
this.$ti=c},
cf:function cf(a,b,c){this.a=a
this.b=b
this.$ti=c},
d3:function d3(a,b,c){this.a=a
this.b=b
this.$ti=c},
cg:function cg(a,b,c){this.a=a
this.b=b
this.$ti=c},
d4:function d4(a){this.$ti=a},
d5:function d5(a){this.$ti=a},
by:function by(a,b){this.a=a
this.$ti=b},
dE:function dE(a,b){this.a=a
this.$ti=b},
c7:function c7(){},
bR:function bR(){},
cN:function cN(){},
kn(a,b,c){var s,r,q,p,o,n,m,l=A.ff(a.ga6(),!0,b),k=l.length,j=0
for(;;){if(!(j<k)){s=!0
break}r=l[j]
if(typeof r!="string"||"__proto__"===r){s=!1
break}++j}if(s){q={}
for(p=0,j=0;j<l.length;l.length===k||(0,A.l)(l),++j,p=o){r=l[j]
c.a(a.l(0,r))
o=p+1
q[r]=p}n=A.ff(a.gb_(),!0,c)
m=new A.c5(q,n,b.j("@<0>").a1(c).j("c5<1,2>"))
m.$keys=l
return m}return new A.d0(A.nb(a,b,c),b.j("@<0>").a1(c).j("d0<1,2>"))},
n0(){throw A.b(A.aN("Cannot modify unmodifiable Map"))},
n1(){throw A.b(A.aN("Cannot modify constant Set"))},
mj(a){var s=A.mi(a)
if(s!=null)return s
return"minified:"+a},
qw(a,b){var s
if(b!=null){s=b.x
if(s!=null)return s}return t.aU.b(a)},
F(a){var s
if(typeof a=="string")return a
if(typeof a=="number"){if(a!==0)return""+a}else if(!0===a)return"true"
else if(!1===a)return"false"
else if(a==null)return"null"
s=J.e9(a)
return s},
dx(a){var s,r=$.lu
if(r==null)r=$.lu=Symbol("identityHashCode")
s=a[r]
if(s==null){s=Math.random()*0x3fffffff|0
a[r]=s}return s},
eH(a){var s,r,q,p
if(a instanceof A.D)return A.ax(A.ay(a),null)
s=J.c2(a)
if(s===B.md||s===B.mf||t.ak.b(a)){r=B.b7(a)
if(r!=="Object"&&r!=="")return r
q=a.constructor
if(typeof q=="function"){p=q.name
if(typeof p=="string"&&p!=="Object"&&p!=="")return p}}return A.ax(A.ay(a),null)},
lv(a){var s,r,q
if(a==null||typeof a=="number"||A.k4(a))return J.e9(a)
if(typeof a=="string")return JSON.stringify(a)
if(a instanceof A.ap)return a.q(0)
if(a instanceof A.T)return a.cl(!0)
s=$.mD()
for(r=0;r<1;++r){q=s[r].eO(a)
if(q!=null)return q}return"Instance of '"+A.eH(a)+"'"},
lt(a){var s,r,q,p,o=a.length
if(o<=500)return String.fromCharCode.apply(null,a)
for(s="",r=0;r<o;r=q){q=r+500
p=q<o?q:o
s+=String.fromCharCode.apply(null,a.slice(r,p))}return s},
oY(a){var s,r,q,p=A.c([],t.t)
for(s=a.length,r=0;r<a.length;a.length===s||(0,A.l)(a),++r){q=a[r]
if(!A.j2(q))throw A.b(A.cr(q))
if(q<=65535)B.a.k(p,q)
else if(q<=1114111){B.a.k(p,55296+(B.b.I(q-65536,10)&1023))
B.a.k(p,56320+(q&1023))}else throw A.b(A.cr(q))}return A.lt(p)},
lw(a){var s,r,q
for(s=a.length,r=0;r<s;++r){q=a[r]
if(!A.j2(q))throw A.b(A.cr(q))
if(q<0)throw A.b(A.cr(q))
if(q>65535)return A.oY(a)}return A.lt(a)},
oZ(a,b,c){var s,r,q,p
if(c<=500&&b===0&&c===a.length)return String.fromCharCode.apply(null,a)
for(s=b,r="";s<c;s=q){q=s+500
p=q<c?q:c
r+=String.fromCharCode.apply(null,a.subarray(s,p))}return r},
M(a){var s
if(0<=a){if(a<=65535)return String.fromCharCode(a)
if(a<=1114111){s=a-65536
return String.fromCharCode((B.b.I(s,10)|55296)>>>0,s&1023|56320)}}throw A.b(A.at(a,0,1114111,null,null))},
cK(a){if(a.date===void 0)a.date=new Date(a.a)
return a.date},
oX(a){var s=A.cK(a).getFullYear()+0
return s},
oV(a){var s=A.cK(a).getMonth()+1
return s},
oR(a){var s=A.cK(a).getDate()+0
return s},
oS(a){var s=A.cK(a).getHours()+0
return s},
oU(a){var s=A.cK(a).getMinutes()+0
return s},
oW(a){var s=A.cK(a).getSeconds()+0
return s},
oT(a){var s=A.cK(a).getMilliseconds()+0
return s},
mb(a){throw A.b(A.cr(a))},
d(a,b){if(a==null)J.J(a)
throw A.b(A.j4(a,b))},
j4(a,b){var s,r="index"
if(!A.j2(b))return new A.bg(!0,b,r,null)
s=A.u(J.J(a))
if(b<0||b>=s)return A.jl(b,s,a,r)
return A.lx(b,r)},
qi(a,b,c){if(a<0||a>c)return A.at(a,0,c,"start",null)
if(b!=null)if(b<a||b>c)return A.at(b,a,c,"end",null)
return new A.bg(!0,b,"end",null)},
cr(a){return new A.bg(!0,a,null,null)},
b(a){return A.ac(a,new Error())},
ac(a,b){var s
if(a==null)a=new A.dB()
b.dartException=a
s=A.qH
if("defineProperty" in Object){Object.defineProperty(b,"message",{get:s})
b.name=""}else b.toString=s
return b},
qH(){return J.e9(this.dartException)},
k(a,b){throw A.ac(a,b==null?new Error():b)},
b_(a,b,c){var s
if(b==null)b=0
if(c==null)c=0
s=Error()
A.k(A.pI(a,b,c),s)},
pI(a,b,c){var s,r,q,p,o,n,m,l,k
if(typeof b=="string")s=b
else{r="[]=;add;removeWhere;retainWhere;removeRange;setRange;setInt8;setInt16;setInt32;setUint8;setUint16;setUint32;setFloat32;setFloat64".split(";")
q=r.length
p=b
if(p>q){c=p/q|0
p%=q}s=r[p]}o=typeof c=="string"?c:"modify;remove from;add to".split(";")[c]
n=t.j.b(a)?"list":"ByteData"
m=a.$flags|0
l="a "
if((m&4)!==0)k="constant "
else if((m&2)!==0){k="unmodifiable "
l="an "}else k=(m&1)!==0?"fixed-length ":""
return new A.dD("'"+s+"': Cannot "+o+" "+l+k+n)},
l(a){throw A.b(A.ab(a))},
bw(a){var s,r,q,p,o,n
a=A.mg(a.replace(String({}),"$receiver$"))
s=a.match(/\\\$[a-zA-Z]+\\\$/g)
if(s==null)s=A.c([],t.s)
r=s.indexOf("\\$arguments\\$")
q=s.indexOf("\\$argumentsExpr\\$")
p=s.indexOf("\\$expr\\$")
o=s.indexOf("\\$method\\$")
n=s.indexOf("\\$receiver\\$")
return new A.iu(a.replace(new RegExp("\\\\\\$arguments\\\\\\$","g"),"((?:x|[^x])*)").replace(new RegExp("\\\\\\$argumentsExpr\\\\\\$","g"),"((?:x|[^x])*)").replace(new RegExp("\\\\\\$expr\\\\\\$","g"),"((?:x|[^x])*)").replace(new RegExp("\\\\\\$method\\\\\\$","g"),"((?:x|[^x])*)").replace(new RegExp("\\\\\\$receiver\\\\\\$","g"),"((?:x|[^x])*)"),r,q,p,o,n)},
iv(a){return function($expr$){var $argumentsExpr$="$arguments$"
try{$expr$.$method$($argumentsExpr$)}catch(s){return s.message}}(a)},
lz(a){return function($expr$){try{$expr$.$method$}catch(s){return s.message}}(a)},
jq(a,b){var s=b==null,r=s?null:b.method
return new A.eq(a,r,s?null:b.receiver)},
aE(a){if(a==null)return new A.is(a)
if(typeof a!=="object")return a
if("dartException" in a)return A.ct(a,a.dartException)
return A.qa(a)},
ct(a,b){if(t.bU.b(b))if(b.$thrownJsError==null)b.$thrownJsError=a
return b},
qa(a){var s,r,q,p,o,n,m,l,k,j,i,h,g
if(!("message" in a))return a
s=a.message
if("number" in a&&typeof a.number=="number"){r=a.number
q=r&65535
if((B.b.I(r,16)&8191)===10)switch(q){case 438:return A.ct(a,A.jq(A.F(s)+" (Error "+q+")",null))
case 445:case 5007:A.F(s)
return A.ct(a,new A.dw())}}if(a instanceof TypeError){p=$.mo()
o=$.mp()
n=$.mq()
m=$.mr()
l=$.mu()
k=$.mv()
j=$.mt()
$.ms()
i=$.mx()
h=$.mw()
g=p.ab(s)
if(g!=null)return A.ct(a,A.jq(A.aP(s),g))
else{g=o.ab(s)
if(g!=null){g.method="call"
return A.ct(a,A.jq(A.aP(s),g))}else if(n.ab(s)!=null||m.ab(s)!=null||l.ab(s)!=null||k.ab(s)!=null||j.ab(s)!=null||m.ab(s)!=null||i.ab(s)!=null||h.ab(s)!=null){A.aP(s)
return A.ct(a,new A.dw())}}return A.ct(a,new A.eP(typeof s=="string"?s:""))}if(a instanceof RangeError){if(typeof s=="string"&&s.indexOf("call stack")!==-1)return new A.dz()
s=function(b){try{return String(b)}catch(f){}return null}(a)
return A.ct(a,new A.bg(!1,null,null,typeof s=="string"?s.replace(/^RangeError:\s*/,""):s))}if(typeof InternalError=="function"&&a instanceof InternalError)if(typeof s=="string"&&s==="too much recursion")return new A.dz()
return a},
kc(a){if(a==null)return J.U(a)
if(typeof a=="object")return A.dx(a)
return J.U(a)},
qc(a){if(typeof a=="number")return B.f.gL(a)
if(a instanceof A.eZ)return A.dx(a)
if(a instanceof A.T)return a.gL(a)
return A.kc(a)},
m8(a,b){var s,r,q,p=a.length
for(s=0;s<p;s=q){r=s+1
q=r+1
b.n(0,a[s],a[r])}return b},
pR(a,b,c,d,e,f){t.Z.a(a)
switch(A.u(b)){case 0:return a.$0()
case 1:return a.$1(c)
case 2:return a.$2(c,d)
case 3:return a.$3(c,d,e)
case 4:return a.$4(c,d,e,f)}throw A.b(new A.iA("Unsupported number of arguments for wrapped closure"))},
qd(a,b){var s=a.$identity
if(!!s)return s
s=A.qe(a,b)
a.$identity=s
return s},
qe(a,b){var s
switch(b){case 0:s=a.$0
break
case 1:s=a.$1
break
case 2:s=a.$2
break
case 3:s=a.$3
break
case 4:s=a.$4
break
default:s=null}if(s!=null)return s.bind(a)
return function(c,d,e){return function(f,g,h,i){return e(c,d,f,g,h,i)}}(a,b,A.pR)},
n_(a2){var s,r,q,p,o,n,m,l,k,j,i=a2.co,h=a2.iS,g=a2.iI,f=a2.nDA,e=a2.aI,d=a2.fs,c=a2.cs,b=d[0],a=c[0],a0=i[b],a1=a2.fT
a1.toString
s=h?Object.create(new A.eL().constructor.prototype):Object.create(new A.cu(null,null).constructor.prototype)
s.$initialize=s.constructor
r=h?function static_tear_off(){this.$initialize()}:function tear_off(a3,a4){this.$initialize(a3,a4)}
s.constructor=r
r.prototype=s
s.$_name=b
s.$_target=a0
q=!h
if(q)p=A.km(b,a0,g,f)
else{s.$static_name=b
p=a0}s.$S=A.mW(a1,h,g)
s[a]=p
for(o=p,n=1;n<d.length;++n){m=d[n]
if(typeof m=="string"){l=i[m]
k=m
m=l}else k=""
j=c[n]
if(j!=null){if(q)m=A.km(k,m,g,f)
s[j]=m}if(n===e)o=m}s.$C=o
s.$R=a2.rC
s.$D=a2.dV
return r},
mW(a,b,c){if(typeof a=="number")return a
if(typeof a=="string"){if(b)throw A.b("Cannot compute signature for static tearoff.")
return function(d,e){return function(){return e(this,d)}}(a,A.mU)}throw A.b("Error in functionType of tearoff")},
mX(a,b,c,d){var s=A.kl
switch(b?-1:a){case 0:return function(e,f){return function(){return f(this)[e]()}}(c,s)
case 1:return function(e,f){return function(g){return f(this)[e](g)}}(c,s)
case 2:return function(e,f){return function(g,h){return f(this)[e](g,h)}}(c,s)
case 3:return function(e,f){return function(g,h,i){return f(this)[e](g,h,i)}}(c,s)
case 4:return function(e,f){return function(g,h,i,j){return f(this)[e](g,h,i,j)}}(c,s)
case 5:return function(e,f){return function(g,h,i,j,k){return f(this)[e](g,h,i,j,k)}}(c,s)
default:return function(e,f){return function(){return e.apply(f(this),arguments)}}(d,s)}},
km(a,b,c,d){if(c)return A.mZ(a,b,d)
return A.mX(b.length,d,a,b)},
mY(a,b,c,d){var s=A.kl,r=A.mV
switch(b?-1:a){case 0:throw A.b(new A.eJ("Intercepted function with no arguments."))
case 1:return function(e,f,g){return function(){return f(this)[e](g(this))}}(c,r,s)
case 2:return function(e,f,g){return function(h){return f(this)[e](g(this),h)}}(c,r,s)
case 3:return function(e,f,g){return function(h,i){return f(this)[e](g(this),h,i)}}(c,r,s)
case 4:return function(e,f,g){return function(h,i,j){return f(this)[e](g(this),h,i,j)}}(c,r,s)
case 5:return function(e,f,g){return function(h,i,j,k){return f(this)[e](g(this),h,i,j,k)}}(c,r,s)
case 6:return function(e,f,g){return function(h,i,j,k,l){return f(this)[e](g(this),h,i,j,k,l)}}(c,r,s)
default:return function(e,f,g){return function(){var q=[g(this)]
Array.prototype.push.apply(q,arguments)
return e.apply(f(this),q)}}(d,r,s)}},
mZ(a,b,c){var s,r
if($.kj==null)$.kj=A.ki("interceptor")
if($.kk==null)$.kk=A.ki("receiver")
s=b.length
r=A.mY(s,c,a,b)
return r},
k6(a){return A.n_(a)},
mU(a,b){return A.e_(v.typeUniverse,A.ay(a.a),b)},
kl(a){return a.a},
mV(a){return a.b},
ki(a){var s,r,q,p=new A.cu("receiver","interceptor"),o=Object.getOwnPropertyNames(p)
o.$flags=1
s=o
for(o=s.length,r=0;r<o;++r){q=s[r]
if(p[q]===a)return q}throw A.b(A.aR("Field name "+a+" not found."))},
j9(a){return v.getIsolateTag(a)},
r9(a,b,c){Object.defineProperty(a,b,{value:c,enumerable:false,writable:true,configurable:true})},
qx(a){var s,r,q,p,o,n=A.aP($.ma.$1(a)),m=$.j5[n]
if(m!=null){Object.defineProperty(a,v.dispatchPropertyName,{value:m,enumerable:false,writable:true,configurable:true})
return m.i}s=$.je[n]
if(s!=null)return s
r=v.interceptorsByTag[n]
if(r==null){q=A.lV($.m5.$2(a,n))
if(q!=null){m=$.j5[q]
if(m!=null){Object.defineProperty(a,v.dispatchPropertyName,{value:m,enumerable:false,writable:true,configurable:true})
return m.i}s=$.je[q]
if(s!=null)return s
r=v.interceptorsByTag[q]
n=q}}if(r==null)return null
s=r.prototype
p=n[0]
if(p==="!"){m=A.ji(s)
$.j5[n]=m
Object.defineProperty(a,v.dispatchPropertyName,{value:m,enumerable:false,writable:true,configurable:true})
return m.i}if(p==="~"){$.je[n]=s
return s}if(p==="-"){o=A.ji(s)
Object.defineProperty(Object.getPrototypeOf(a),v.dispatchPropertyName,{value:o,enumerable:false,writable:true,configurable:true})
return o.i}if(p==="+")return A.me(a,s)
if(p==="*")throw A.b(A.lA(n))
if(v.leafTags[n]===true){o=A.ji(s)
Object.defineProperty(Object.getPrototypeOf(a),v.dispatchPropertyName,{value:o,enumerable:false,writable:true,configurable:true})
return o.i}else return A.me(a,s)},
me(a,b){var s=Object.getPrototypeOf(a)
Object.defineProperty(s,v.dispatchPropertyName,{value:J.ka(b,s,null,null),enumerable:false,writable:true,configurable:true})
return b},
ji(a){return J.ka(a,!1,null,!!a.$iep)},
qz(a,b,c){var s=b.prototype
if(v.leafTags[a]===true)return A.ji(s)
else return J.ka(s,c,null,null)},
qs(){if(!0===$.k8)return
$.k8=!0
A.qt()},
qt(){var s,r,q,p,o,n,m,l
$.j5=Object.create(null)
$.je=Object.create(null)
A.qr()
s=v.interceptorsByTag
r=Object.getOwnPropertyNames(s)
if(typeof window!="undefined"){window
q=function(){}
for(p=0;p<r.length;++p){o=r[p]
n=$.mf.$1(o)
if(n!=null){m=A.qz(o,s[o],n)
if(m!=null){Object.defineProperty(n,v.dispatchPropertyName,{value:m,enumerable:false,writable:true,configurable:true})
q.prototype=n}}}}for(p=0;p<r.length;++p){o=r[p]
if(/^[A-Za-z_]/.test(o)){l=s[o]
s["!"+o]=l
s["~"+o]=l
s["-"+o]=l
s["+"+o]=l
s["*"+o]=l}}},
qr(){var s,r,q,p,o,n,m=B.d6()
m=A.cW(B.d7,A.cW(B.d8,A.cW(B.b8,A.cW(B.b8,A.cW(B.d9,A.cW(B.da,A.cW(B.db(B.b7),m)))))))
if(typeof dartNativeDispatchHooksTransformer!="undefined"){s=dartNativeDispatchHooksTransformer
if(typeof s=="function")s=[s]
if(Array.isArray(s))for(r=0;r<s.length;++r){q=s[r]
if(typeof q=="function")m=q(m)||m}}p=m.getTag
o=m.getUnknownTag
n=m.prototypeForTag
$.ma=new A.jb(p)
$.m5=new A.jc(o)
$.mf=new A.jd(n)},
cW(a,b){return a(b)||b},
pi(a,b){var s,r
for(s=0;s<a.length;++s){r=a[s]
if(!(s<b.length))return A.d(b,s)
if(!J.ah(r,b[s]))return!1}return!0},
qg(a,b){var s=b.length,r=v.rttc[""+s+";"+a]
if(r==null)return null
if(s===0)return r
if(s===r.length)return r.apply(null,b)
return r(b)},
qk(a){if(a.indexOf("$",0)>=0)return a.replace(/\$/g,"$$$$")
return a},
mg(a){if(/[[\]{}()*+?.\\^$|]/.test(a))return a.replace(/[[\]{}()*+?.\\^$|]/g,"\\$&")
return a},
mh(a,b,c){var s=A.qE(a,b,c)
return s},
qE(a,b,c){var s,r,q
if(b===""){if(a==="")return c
s=a.length
for(r=c,q=0;q<s;++q)r=r+a[q]+c
return r.charCodeAt(0)==0?r:r}if(a.indexOf(b,0)<0)return a
if(a.length<500||c.indexOf("$",0)>=0)return a.split(b).join(c)
return a.replace(new RegExp(A.mg(b),"g"),A.qk(c))},
bT:function bT(a,b){this.a=a
this.b=b},
bz:function bz(a,b){this.a=a
this.b=b},
ba:function ba(a,b){this.a=a
this.b=b},
dM:function dM(a,b){this.a=a
this.b=b},
dN:function dN(a,b){this.a=a
this.b=b},
dO:function dO(a,b){this.a=a
this.b=b},
dP:function dP(a,b){this.a=a
this.b=b},
bA:function bA(a,b){this.a=a
this.b=b},
B:function B(a,b,c){this.a=a
this.b=b
this.c=c},
cP:function cP(a,b,c){this.a=a
this.b=b
this.c=c},
dQ:function dQ(a){this.a=a},
am:function am(a){this.a=a},
dR:function dR(a){this.a=a},
dS:function dS(a){this.a=a},
dT:function dT(a){this.a=a},
dU:function dU(a){this.a=a},
d0:function d0(a,b){this.a=a
this.$ti=b},
cw:function cw(){},
c5:function c5(a,b,c){this.a=a
this.b=b
this.$ti=c},
ci:function ci(a,b){this.a=a
this.$ti=b},
cj:function cj(a,b,c){var _=this
_.a=a
_.b=b
_.c=0
_.d=null
_.$ti=c},
b2:function b2(a,b){this.a=a
this.$ti=b},
d1:function d1(){},
d2:function d2(a,b,c){this.a=a
this.b=b
this.$ti=c},
el:function el(){},
cx:function cx(a,b){this.a=a
this.$ti=b},
dy:function dy(){},
iu:function iu(a,b,c,d,e,f){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e
_.f=f},
dw:function dw(){},
eq:function eq(a,b,c){this.a=a
this.b=b
this.c=c},
eP:function eP(a){this.a=a},
is:function is(a){this.a=a},
ap:function ap(){},
ed:function ed(){},
ee:function ee(){},
eM:function eM(){},
eL:function eL(){},
cu:function cu(a,b){this.a=a
this.b=b},
eJ:function eJ(a){this.a=a},
b3:function b3(a){var _=this
_.a=0
_.f=_.e=_.d=_.c=_.b=null
_.r=0
_.$ti=a},
fa:function fa(a){this.a=a},
fd:function fd(a,b){var _=this
_.a=a
_.b=b
_.d=_.c=null},
Y:function Y(a,b){this.a=a
this.$ti=b},
de:function de(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.d=null
_.$ti=d},
b4:function b4(a,b){this.a=a
this.$ti=b},
df:function df(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.d=null
_.$ti=d},
dc:function dc(a,b){this.a=a
this.$ti=b},
dd:function dd(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.d=null
_.$ti=d},
da:function da(a){var _=this
_.a=0
_.f=_.e=_.d=_.c=_.b=null
_.r=0
_.$ti=a},
jb:function jb(a){this.a=a},
jc:function jc(a){this.a=a},
jd:function jd(a){this.a=a},
T:function T(){},
aO:function aO(){},
cm:function cm(){},
b9:function b9(){},
qF(a){throw A.ac(A.ku(a),new Error())},
qG(){throw A.ac(A.ku(""),new Error())},
bS(){var s=new A.iy()
return s.b=s},
iy:function iy(){this.b=null},
aD(a){return a},
oO(a){return new Uint8Array(a)},
oP(a,b,c){return c==null?new Uint8Array(a,b):new Uint8Array(a,b,c)},
lX(a,b,c){if(a>>>0!==a||a>=c)throw A.b(A.j4(b,a))},
pG(a,b,c){var s
if(!(a>>>0!==a))if(b==null)s=a>c
else s=b>>>0!==b||a>b||b>c
else s=!0
if(s)throw A.b(A.qi(a,b,c))
if(b==null)return c
return b},
cb:function cb(){},
du:function du(){},
iK:function iK(a){this.a=a},
eE:function eE(){},
bN:function bN(){},
dt:function dt(){},
cc:function cc(){},
dK:function dK(){},
dL:function dL(){},
jV(a,b){var s=b.c
return s==null?b.c=A.dY(a,"kq",[b.x]):s},
ly(a){var s=a.w
if(s===6||s===7)return A.ly(a.x)
return s===11||s===12},
p0(a){return a.as},
e7(a,b){var s,r=b.length
for(s=0;s<r;++s)if(!a[s].b(b[s]))return!1
return!0},
a2(a){return A.iJ(v.typeUniverse,a,!1)},
qv(a,b){var s,r,q,p,o
if(a==null)return null
s=b.y
r=a.Q
if(r==null)r=a.Q=new Map()
q=b.as
p=r.get(q)
if(p!=null)return p
o=A.c_(v.typeUniverse,a.x,s,0)
r.set(q,o)
return o},
c_(a1,a2,a3,a4){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0=a2.w
switch(a0){case 5:case 1:case 2:case 3:case 4:return a2
case 6:s=a2.x
r=A.c_(a1,s,a3,a4)
if(r===s)return a2
return A.lI(a1,r,!0)
case 7:s=a2.x
r=A.c_(a1,s,a3,a4)
if(r===s)return a2
return A.lH(a1,r,!0)
case 8:q=a2.y
p=A.cV(a1,q,a3,a4)
if(p===q)return a2
return A.dY(a1,a2.x,p)
case 9:o=a2.x
n=A.c_(a1,o,a3,a4)
m=a2.y
l=A.cV(a1,m,a3,a4)
if(n===o&&l===m)return a2
return A.k_(a1,n,l)
case 10:k=a2.x
j=a2.y
i=A.cV(a1,j,a3,a4)
if(i===j)return a2
return A.lJ(a1,k,i)
case 11:h=a2.x
g=A.c_(a1,h,a3,a4)
f=a2.y
e=A.q7(a1,f,a3,a4)
if(g===h&&e===f)return a2
return A.lG(a1,g,e)
case 12:d=a2.y
a4+=d.length
c=A.cV(a1,d,a3,a4)
o=a2.x
n=A.c_(a1,o,a3,a4)
if(c===d&&n===o)return a2
return A.k0(a1,n,c,!0)
case 13:b=a2.x
if(b<a4)return a2
a=a3[b-a4]
if(a==null)return a2
return a
default:throw A.b(A.eb("Attempted to substitute unexpected RTI kind "+a0))}},
cV(a,b,c,d){var s,r,q,p,o=b.length,n=A.iQ(o)
for(s=!1,r=0;r<o;++r){q=b[r]
p=A.c_(a,q,c,d)
if(p!==q)s=!0
n[r]=p}return s?n:b},
q8(a,b,c,d){var s,r,q,p,o,n,m=b.length,l=A.iQ(m)
for(s=!1,r=0;r<m;r+=3){q=b[r]
p=b[r+1]
o=b[r+2]
n=A.c_(a,o,c,d)
if(n!==o)s=!0
l.splice(r,3,q,p,n)}return s?l:b},
q7(a,b,c,d){var s,r=b.a,q=A.cV(a,r,c,d),p=b.b,o=A.cV(a,p,c,d),n=b.c,m=A.q8(a,n,c,d)
if(q===r&&o===p&&m===n)return b
s=new A.eV()
s.a=q
s.b=o
s.c=m
return s},
c(a,b){a[v.arrayRti]=b
return a},
j3(a){var s=a.$S
if(s!=null){if(typeof s=="number")return A.qq(s)
return a.$S()}return null},
qu(a,b){var s
if(A.ly(b))if(a instanceof A.ap){s=A.j3(a)
if(s!=null)return s}return A.ay(a)},
ay(a){if(a instanceof A.D)return A.w(a)
if(Array.isArray(a))return A.q(a)
return A.k3(J.c2(a))},
q(a){var s=a[v.arrayRti],r=t.gn
if(s==null)return r
if(s.constructor!==r.constructor)return r
return s},
w(a){var s=a.$ti
return s!=null?s:A.k3(a)},
k3(a){var s=a.constructor,r=s.$ccache
if(r!=null)return r
return A.pP(a,s)},
pP(a,b){var s=a instanceof A.ap?Object.getPrototypeOf(Object.getPrototypeOf(a)).constructor:b,r=A.pr(v.typeUniverse,s.name)
b.$ccache=r
return r},
qq(a){var s,r=v.types,q=r[a]
if(typeof q=="string"){s=A.iJ(v.typeUniverse,q,!1)
r[a]=s
return s}return q},
m9(a){return A.bD(A.w(a))},
k7(a){var s=A.j3(a)
return A.bD(s==null?A.ay(a):s)},
k5(a){var s
if(a instanceof A.T)return A.ql(a.$r,a.aI())
s=a instanceof A.ap?A.j3(a):null
if(s!=null)return s
if(t.dm.b(a))return J.mQ(a).a
if(Array.isArray(a))return A.q(a)
return A.ay(a)},
bD(a){var s=a.r
return s==null?a.r=new A.eZ(a):s},
ql(a,b){var s,r,q=b,p=q.length
if(p===0)return t.bQ
if(0>=p)return A.d(q,0)
s=A.e_(v.typeUniverse,A.k5(q[0]),"@<0>")
for(r=1;r<p;++r){if(!(r<q.length))return A.d(q,r)
s=A.lL(v.typeUniverse,s,A.k5(q[r]))}return A.e_(v.typeUniverse,s,a)},
jj(a){return A.bD(A.iJ(v.typeUniverse,a,!1))},
pO(a){var s=this
s.b=A.q6(s)
return s.b(a)},
q6(a){var s,r,q,p,o
if(a===t.K)return A.pX
if(A.cs(a))return A.q0
s=a.w
if(s===6)return A.pM
if(s===1)return A.m3
if(s===7)return A.pS
r=A.q5(a)
if(r!=null)return r
if(s===8){q=a.x
if(a.y.every(A.cs)){a.f="$i"+q
if(q==="j")return A.pV
if(a===t.x)return A.pU
return A.q_}}else if(s===10){p=A.qg(a.x,a.y)
o=p==null?A.m3:p
return o==null?A.lU(o):o}return A.pK},
q5(a){if(a.w===8){if(a===t.S)return A.j2
if(a===t.h||a===t.o)return A.pW
if(a===t.N)return A.pZ
if(a===t.y)return A.k4}return null},
pN(a){var s=this,r=A.pJ
if(A.cs(s))r=A.pD
else if(s===t.K)r=A.lU
else if(A.cX(s)){r=A.pL
if(s===t.h6)r=A.k2
else if(s===t.dk)r=A.lV
else if(s===t.fQ)r=A.pz
else if(s===t.cg)r=A.lT
else if(s===t.fX)r=A.pA
else if(s===t.an)r=A.pC}else if(s===t.S)r=A.u
else if(s===t.N)r=A.aP
else if(s===t.y)r=A.lR
else if(s===t.o)r=A.aw
else if(s===t.h)r=A.lS
else if(s===t.x)r=A.pB
s.a=r
return s.a(a)},
pK(a){var s=this
if(a==null)return A.cX(s)
return A.mc(v.typeUniverse,A.qu(a,s),s)},
pM(a){if(a==null)return!0
return this.x.b(a)},
q_(a){var s,r=this
if(a==null)return A.cX(r)
s=r.f
if(a instanceof A.D)return!!a[s]
return!!J.c2(a)[s]},
pV(a){var s,r=this
if(a==null)return A.cX(r)
if(typeof a!="object")return!1
if(Array.isArray(a))return!0
s=r.f
if(a instanceof A.D)return!!a[s]
return!!J.c2(a)[s]},
pU(a){var s=this
if(a==null)return!1
if(typeof a=="object"){if(a instanceof A.D)return!!a[s.f]
return!0}if(typeof a=="function")return!0
return!1},
m2(a){if(typeof a=="object"){if(a instanceof A.D)return t.x.b(a)
return!0}if(typeof a=="function")return!0
return!1},
pJ(a){var s=this
if(a==null){if(A.cX(s))return a}else if(s.b(a))return a
throw A.ac(A.lZ(a,s),new Error())},
pL(a){var s=this
if(a==null||s.b(a))return a
throw A.ac(A.lZ(a,s),new Error())},
lZ(a,b){return new A.cQ("TypeError: "+A.lB(a,A.ax(b,null)))},
qb(a,b,c,d){if(A.mc(v.typeUniverse,a,b))return a
throw A.ac(A.pj("The type argument '"+A.ax(a,null)+"' is not a subtype of the type variable bound '"+A.ax(b,null)+"' of type variable '"+c+"' in '"+d+"'."),new Error())},
lB(a,b){return A.ej(a)+": type '"+A.ax(A.k5(a),null)+"' is not a subtype of type '"+b+"'"},
pj(a){return new A.cQ("TypeError: "+a)},
aY(a,b){return new A.cQ("TypeError: "+A.lB(a,b))},
pS(a){var s=this
return s.x.b(a)||A.jV(v.typeUniverse,s).b(a)},
pX(a){return a!=null},
lU(a){if(a!=null)return a
throw A.ac(A.aY(a,"Object"),new Error())},
q0(a){return!0},
pD(a){return a},
m3(a){return!1},
k4(a){return!0===a||!1===a},
lR(a){if(!0===a)return!0
if(!1===a)return!1
throw A.ac(A.aY(a,"bool"),new Error())},
pz(a){if(!0===a)return!0
if(!1===a)return!1
if(a==null)return a
throw A.ac(A.aY(a,"bool?"),new Error())},
lS(a){if(typeof a=="number")return a
throw A.ac(A.aY(a,"double"),new Error())},
pA(a){if(typeof a=="number")return a
if(a==null)return a
throw A.ac(A.aY(a,"double?"),new Error())},
j2(a){return typeof a=="number"&&Math.floor(a)===a},
u(a){if(typeof a=="number"&&Math.floor(a)===a)return a
throw A.ac(A.aY(a,"int"),new Error())},
k2(a){if(typeof a=="number"&&Math.floor(a)===a)return a
if(a==null)return a
throw A.ac(A.aY(a,"int?"),new Error())},
pW(a){return typeof a=="number"},
aw(a){if(typeof a=="number")return a
throw A.ac(A.aY(a,"num"),new Error())},
lT(a){if(typeof a=="number")return a
if(a==null)return a
throw A.ac(A.aY(a,"num?"),new Error())},
pZ(a){return typeof a=="string"},
aP(a){if(typeof a=="string")return a
throw A.ac(A.aY(a,"String"),new Error())},
lV(a){if(typeof a=="string")return a
if(a==null)return a
throw A.ac(A.aY(a,"String?"),new Error())},
pB(a){if(A.m2(a))return a
throw A.ac(A.aY(a,"JSObject"),new Error())},
pC(a){if(a==null)return a
if(A.m2(a))return a
throw A.ac(A.aY(a,"JSObject?"),new Error())},
m4(a,b){var s,r,q
for(s="",r="",q=0;q<a.length;++q,r=", ")s+=r+A.ax(a[q],b)
return s},
q4(a,b){var s,r,q,p,o,n,m=a.x,l=a.y
if(""===m)return"("+A.m4(l,b)+")"
s=l.length
r=m.split(",")
q=r.length-s
for(p="(",o="",n=0;n<s;++n,o=", "){p+=o
if(q===0)p+="{"
p+=A.ax(l[n],b)
if(q>=0)p+=" "+r[q];++q}return p+"})"},
m_(a3,a4,a5){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1=", ",a2=null
if(a5!=null){s=a5.length
if(a4==null)a4=A.c([],t.s)
else a2=a4.length
r=a4.length
for(q=s;q>0;--q)B.a.k(a4,"T"+(r+q))
for(p=t.X,o="<",n="",q=0;q<s;++q,n=a1){m=a4.length
l=m-1-q
if(!(l>=0))return A.d(a4,l)
o=o+n+a4[l]
k=a5[q]
j=k.w
if(!(j===2||j===3||j===4||j===5||k===p))o+=" extends "+A.ax(k,a4)}o+=">"}else o=""
p=a3.x
i=a3.y
h=i.a
g=h.length
f=i.b
e=f.length
d=i.c
c=d.length
b=A.ax(p,a4)
for(a="",a0="",q=0;q<g;++q,a0=a1)a+=a0+A.ax(h[q],a4)
if(e>0){a+=a0+"["
for(a0="",q=0;q<e;++q,a0=a1)a+=a0+A.ax(f[q],a4)
a+="]"}if(c>0){a+=a0+"{"
for(a0="",q=0;q<c;q+=3,a0=a1){a+=a0
if(d[q+1])a+="required "
a+=A.ax(d[q+2],a4)+" "+d[q]}a+="}"}if(a2!=null){a4.toString
a4.length=a2}return o+"("+a+") => "+b},
ax(a,b){var s,r,q,p,o,n,m,l=a.w
if(l===5)return"erased"
if(l===2)return"dynamic"
if(l===3)return"void"
if(l===1)return"Never"
if(l===4)return"any"
if(l===6){s=a.x
r=A.ax(s,b)
q=s.w
return(q===11||q===12?"("+r+")":r)+"?"}if(l===7)return"FutureOr<"+A.ax(a.x,b)+">"
if(l===8){p=A.q9(a.x)
o=a.y
return o.length>0?p+("<"+A.m4(o,b)+">"):p}if(l===10)return A.q4(a,b)
if(l===11)return A.m_(a,b,null)
if(l===12)return A.m_(a.x,b,a.y)
if(l===13){n=a.x
m=b.length
n=m-1-n
if(!(n>=0&&n<m))return A.d(b,n)
return b[n]}return"?"},
q9(a){var s=A.mi(a)
if(s!=null)return s
return"minified:"+a},
ps(a,b){var s=a.tR[b]
while(typeof s=="string")s=a.tR[s]
return s},
pr(a,b){var s,r,q,p,o,n=a.eT,m=n[b]
if(m==null)return A.iJ(a,b,!1)
else if(typeof m=="number"){s=m
r=A.dZ(a,5,"#")
q=A.iQ(s)
for(p=0;p<s;++p)q[p]=r
o=A.dY(a,b,q)
n[b]=o
return o}else return m},
pq(a,b){return A.lN(a.tR,b)},
pp(a,b){return A.lN(a.eT,b)},
iJ(a,b,c){var s,r=a.eC,q=r.get(b)
if(q!=null)return q
s=A.lK(a,null,b,!1)
r.set(b,s)
return s},
e_(a,b,c){var s,r,q=b.z
if(q==null)q=b.z=new Map()
s=q.get(c)
if(s!=null)return s
r=A.lK(a,b,c,!0)
q.set(c,r)
return r},
lL(a,b,c){var s,r,q,p=b.Q
if(p==null)p=b.Q=new Map()
s=c.as
r=p.get(s)
if(r!=null)return r
q=A.k_(a,b,c.w===9?c.y:[c])
p.set(s,q)
return q},
lK(a,b,c,d){return A.pg(A.pa(a,b,c,d))},
bV(a,b){b.a=A.pN
b.b=A.pO
return b},
dZ(a,b,c){var s,r,q=a.eC.get(c)
if(q!=null)return q
s=new A.b7(null,null)
s.w=b
s.as=c
r=A.bV(a,s)
a.eC.set(c,r)
return r},
lI(a,b,c){var s,r=b.as+"?",q=a.eC.get(r)
if(q!=null)return q
s=A.pn(a,b,r,c)
a.eC.set(r,s)
return s},
pn(a,b,c,d){var s,r,q
if(d){s=b.w
r=!0
if(!A.cs(b))if(!(b===t.b||b===t.T))if(s!==6)r=s===7&&A.cX(b.x)
if(r)return b
else if(s===1)return t.b}q=new A.b7(null,null)
q.w=6
q.x=b
q.as=c
return A.bV(a,q)},
lH(a,b,c){var s,r=b.as+"/",q=a.eC.get(r)
if(q!=null)return q
s=A.pl(a,b,r,c)
a.eC.set(r,s)
return s},
pl(a,b,c,d){var s,r
if(d){s=b.w
if(A.cs(b)||b===t.K)return b
else if(s===1)return A.dY(a,"kq",[b])
else if(b===t.b||b===t.T)return t.bG}r=new A.b7(null,null)
r.w=7
r.x=b
r.as=c
return A.bV(a,r)},
po(a,b){var s,r,q=""+b+"^",p=a.eC.get(q)
if(p!=null)return p
s=new A.b7(null,null)
s.w=13
s.x=b
s.as=q
r=A.bV(a,s)
a.eC.set(q,r)
return r},
dX(a){var s,r,q,p=a.length
for(s="",r="",q=0;q<p;++q,r=",")s+=r+a[q].as
return s},
pk(a){var s,r,q,p,o,n=a.length
for(s="",r="",q=0;q<n;q+=3,r=","){p=a[q]
o=a[q+1]?"!":":"
s+=r+p+o+a[q+2].as}return s},
dY(a,b,c){var s,r,q,p=b
if(c.length>0)p+="<"+A.dX(c)+">"
s=a.eC.get(p)
if(s!=null)return s
r=new A.b7(null,null)
r.w=8
r.x=b
r.y=c
if(c.length>0)r.c=c[0]
r.as=p
q=A.bV(a,r)
a.eC.set(p,q)
return q},
k_(a,b,c){var s,r,q,p,o,n
if(b.w===9){s=b.x
r=b.y.concat(c)}else{r=c
s=b}q=s.as+(";<"+A.dX(r)+">")
p=a.eC.get(q)
if(p!=null)return p
o=new A.b7(null,null)
o.w=9
o.x=s
o.y=r
o.as=q
n=A.bV(a,o)
a.eC.set(q,n)
return n},
lJ(a,b,c){var s,r,q="+"+(b+"("+A.dX(c)+")"),p=a.eC.get(q)
if(p!=null)return p
s=new A.b7(null,null)
s.w=10
s.x=b
s.y=c
s.as=q
r=A.bV(a,s)
a.eC.set(q,r)
return r},
lG(a,b,c){var s,r,q,p,o,n=b.as,m=c.a,l=m.length,k=c.b,j=k.length,i=c.c,h=i.length,g="("+A.dX(m)
if(j>0){s=l>0?",":""
g+=s+"["+A.dX(k)+"]"}if(h>0){s=l>0?",":""
g+=s+"{"+A.pk(i)+"}"}r=n+(g+")")
q=a.eC.get(r)
if(q!=null)return q
p=new A.b7(null,null)
p.w=11
p.x=b
p.y=c
p.as=r
o=A.bV(a,p)
a.eC.set(r,o)
return o},
k0(a,b,c,d){var s,r=b.as+("<"+A.dX(c)+">"),q=a.eC.get(r)
if(q!=null)return q
s=A.pm(a,b,c,r,d)
a.eC.set(r,s)
return s},
pm(a,b,c,d,e){var s,r,q,p,o,n,m,l
if(e){s=c.length
r=A.iQ(s)
for(q=0,p=0;p<s;++p){o=c[p]
if(o.w===1){r[p]=o;++q}}if(q>0){n=A.c_(a,b,r,0)
m=A.cV(a,c,r,0)
return A.k0(a,n,m,c!==m)}}l=new A.b7(null,null)
l.w=12
l.x=b
l.y=c
l.as=d
return A.bV(a,l)},
pa(a,b,c,d){return{u:a,e:b,r:c,s:[],p:0,n:d}},
pg(a){var s,r,q,p,o,n,m,l=a.r,k=a.s
for(s=l.length,r=0;r<s;){q=l.charCodeAt(r)
if(q>=48&&q<=57)r=A.pc(r+1,q,l,k)
else if((((q|32)>>>0)-97&65535)<26||q===95||q===36||q===124)r=A.lD(a,r,l,k,!1)
else if(q===46)r=A.lD(a,r,l,k,!0)
else{++r
switch(q){case 44:break
case 58:k.push(!1)
break
case 33:k.push(!0)
break
case 59:k.push(A.cl(a.u,a.e,k.pop()))
break
case 94:k.push(A.po(a.u,k.pop()))
break
case 35:k.push(A.dZ(a.u,5,"#"))
break
case 64:k.push(A.dZ(a.u,2,"@"))
break
case 126:k.push(A.dZ(a.u,3,"~"))
break
case 60:k.push(a.p)
a.p=k.length
break
case 62:A.pe(a,k)
break
case 38:A.pd(a,k)
break
case 63:p=a.u
k.push(A.lI(p,A.cl(p,a.e,k.pop()),a.n))
break
case 47:p=a.u
k.push(A.lH(p,A.cl(p,a.e,k.pop()),a.n))
break
case 40:k.push(-3)
k.push(a.p)
a.p=k.length
break
case 41:A.pb(a,k)
break
case 91:k.push(a.p)
a.p=k.length
break
case 93:o=k.splice(a.p)
A.lE(a.u,a.e,o)
a.p=k.pop()
k.push(o)
k.push(-1)
break
case 123:k.push(a.p)
a.p=k.length
break
case 125:o=k.splice(a.p)
A.ph(a.u,a.e,o)
a.p=k.pop()
k.push(o)
k.push(-2)
break
case 43:n=l.indexOf("(",r)
k.push(l.substring(r,n))
k.push(-4)
k.push(a.p)
a.p=k.length
r=n+1
break
default:throw"Bad character "+q}}}m=k.pop()
return A.cl(a.u,a.e,m)},
pc(a,b,c,d){var s,r,q=b-48
for(s=c.length;a<s;++a){r=c.charCodeAt(a)
if(!(r>=48&&r<=57))break
q=q*10+(r-48)}d.push(q)
return a},
lD(a,b,c,d,e){var s,r,q,p,o,n,m=b+1
for(s=c.length;m<s;++m){r=c.charCodeAt(m)
if(r===46){if(e)break
e=!0}else{if(!((((r|32)>>>0)-97&65535)<26||r===95||r===36||r===124))q=r>=48&&r<=57
else q=!0
if(!q)break}}p=c.substring(b,m)
if(e){s=a.u
o=a.e
if(o.w===9)o=o.x
n=A.ps(s,o.x)[p]
if(n==null)A.k('No "'+p+'" in "'+A.p0(o)+'"')
d.push(A.e_(s,o,n))}else d.push(p)
return m},
pe(a,b){var s,r=a.u,q=A.lC(a,b),p=b.pop()
if(typeof p=="string")b.push(A.dY(r,p,q))
else{s=A.cl(r,a.e,p)
switch(s.w){case 11:b.push(A.k0(r,s,q,a.n))
break
default:b.push(A.k_(r,s,q))
break}}},
pb(a,b){var s,r,q,p=a.u,o=b.pop(),n=null,m=null
if(typeof o=="number")switch(o){case-1:n=b.pop()
break
case-2:m=b.pop()
break
default:b.push(o)
break}else b.push(o)
s=A.lC(a,b)
o=b.pop()
switch(o){case-3:o=b.pop()
if(n==null)n=p.sEA
if(m==null)m=p.sEA
r=A.cl(p,a.e,o)
q=new A.eV()
q.a=s
q.b=n
q.c=m
b.push(A.lG(p,r,q))
return
case-4:b.push(A.lJ(p,b.pop(),s))
return
default:throw A.b(A.eb("Unexpected state under `()`: "+A.F(o)))}},
pd(a,b){var s=b.pop()
if(0===s){b.push(A.dZ(a.u,1,"0&"))
return}if(1===s){b.push(A.dZ(a.u,4,"1&"))
return}throw A.b(A.eb("Unexpected extended operation "+A.F(s)))},
lC(a,b){var s=b.splice(a.p)
A.lE(a.u,a.e,s)
a.p=b.pop()
return s},
cl(a,b,c){if(typeof c=="string")return A.dY(a,c,a.sEA)
else if(typeof c=="number"){b.toString
return A.pf(a,b,c)}else return c},
lE(a,b,c){var s,r=c.length
for(s=0;s<r;++s)c[s]=A.cl(a,b,c[s])},
ph(a,b,c){var s,r=c.length
for(s=2;s<r;s+=3)c[s]=A.cl(a,b,c[s])},
pf(a,b,c){var s,r,q=b.w
if(q===9){if(c===0)return b.x
s=b.y
r=s.length
if(c<=r)return s[c-1]
c-=r
b=b.x
q=b.w}else if(c===0)return b
if(q!==8)throw A.b(A.eb("Indexed base must be an interface type"))
s=b.y
if(c<=s.length)return s[c-1]
throw A.b(A.eb("Bad index "+c+" for "+b.q(0)))},
mc(a,b,c){var s,r=b.d
if(r==null)r=b.d=new Map()
s=r.get(c)
if(s==null){s=A.aa(a,b,null,c,null)
r.set(c,s)}return s},
aa(a,b,c,d,e){var s,r,q,p,o,n,m,l,k,j,i
if(b===d)return!0
if(A.cs(d))return!0
s=b.w
if(s===4)return!0
if(A.cs(b))return!1
if(b.w===1)return!0
r=s===13
if(r)if(A.aa(a,c[b.x],c,d,e))return!0
q=d.w
p=t.b
if(b===p||b===t.T){if(q===7)return A.aa(a,b,c,d.x,e)
return d===p||d===t.T||q===6}if(d===t.K){if(s===7)return A.aa(a,b.x,c,d,e)
return s!==6}if(s===7){if(!A.aa(a,b.x,c,d,e))return!1
return A.aa(a,A.jV(a,b),c,d,e)}if(s===6)return A.aa(a,p,c,d,e)&&A.aa(a,b.x,c,d,e)
if(q===7){if(A.aa(a,b,c,d.x,e))return!0
return A.aa(a,b,c,A.jV(a,d),e)}if(q===6)return A.aa(a,b,c,p,e)||A.aa(a,b,c,d.x,e)
if(r)return!1
p=s!==11
if((!p||s===12)&&d===t.Z)return!0
o=s===10
if(o&&d===t.gT)return!0
if(q===12){if(b===t.cj)return!0
if(s!==12)return!1
n=b.y
m=d.y
l=n.length
if(l!==m.length)return!1
c=c==null?n:n.concat(c)
e=e==null?m:m.concat(e)
for(k=0;k<l;++k){j=n[k]
i=m[k]
if(!A.aa(a,j,c,i,e)||!A.aa(a,i,e,j,c))return!1}return A.m1(a,b.x,c,d.x,e)}if(q===11){if(b===t.cj)return!0
if(p)return!1
return A.m1(a,b,c,d,e)}if(s===8){if(q!==8)return!1
return A.pT(a,b,c,d,e)}if(o&&q===10)return A.pY(a,b,c,d,e)
return!1},
m1(a3,a4,a5,a6,a7){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2
if(!A.aa(a3,a4.x,a5,a6.x,a7))return!1
s=a4.y
r=a6.y
q=s.a
p=r.a
o=q.length
n=p.length
if(o>n)return!1
m=n-o
l=s.b
k=r.b
j=l.length
i=k.length
if(o+j<n+i)return!1
for(h=0;h<o;++h){g=q[h]
if(!A.aa(a3,p[h],a7,g,a5))return!1}for(h=0;h<m;++h){g=l[h]
if(!A.aa(a3,p[o+h],a7,g,a5))return!1}for(h=0;h<i;++h){g=l[m+h]
if(!A.aa(a3,k[h],a7,g,a5))return!1}f=s.c
e=r.c
d=f.length
c=e.length
for(b=0,a=0;a<c;a+=3){a0=e[a]
for(;;){if(b>=d)return!1
a1=f[b]
b+=3
if(a0<a1)return!1
a2=f[b-2]
if(a1<a0){if(a2)return!1
continue}g=e[a+1]
if(a2&&!g)return!1
g=f[b-1]
if(!A.aa(a3,e[a+2],a7,g,a5))return!1
break}}while(b<d){if(f[b+1])return!1
b+=3}return!0},
pT(a,b,c,d,e){var s,r,q,p,o,n=b.x,m=d.x
while(n!==m){s=a.tR[n]
if(s==null)return!1
if(typeof s=="string"){n=s
continue}r=s[m]
if(r==null)return!1
q=r.length
p=q>0?new Array(q):v.typeUniverse.sEA
for(o=0;o<q;++o)p[o]=A.e_(a,b,r[o])
return A.lQ(a,p,null,c,d.y,e)}return A.lQ(a,b.y,null,c,d.y,e)},
lQ(a,b,c,d,e,f){var s,r=b.length
for(s=0;s<r;++s)if(!A.aa(a,b[s],d,e[s],f))return!1
return!0},
pY(a,b,c,d,e){var s,r=b.y,q=d.y,p=r.length
if(p!==q.length)return!1
if(b.x!==d.x)return!1
for(s=0;s<p;++s)if(!A.aa(a,r[s],c,q[s],e))return!1
return!0},
cX(a){var s=a.w,r=!0
if(!(a===t.b||a===t.T))if(!A.cs(a))if(s!==6)r=s===7&&A.cX(a.x)
return r},
cs(a){var s=a.w
return s===2||s===3||s===4||s===5||a===t.X},
lN(a,b){var s,r,q=Object.keys(b),p=q.length
for(s=0;s<p;++s){r=q[s]
a[r]=b[r]}},
iQ(a){return a>0?new Array(a):v.typeUniverse.sEA},
b7:function b7(a,b){var _=this
_.a=a
_.b=b
_.r=_.f=_.d=_.c=null
_.w=0
_.as=_.Q=_.z=_.y=_.x=null},
eV:function eV(){this.c=this.b=this.a=null},
eZ:function eZ(a){this.a=a},
eU:function eU(){},
cQ:function cQ(a){this.a=a},
lF(a,b,c){return 0},
bB:function bB(a,b){var _=this
_.a=a
_.e=_.d=_.c=_.b=null
_.$ti=b},
bU:function bU(a,b){this.a=a
this.$ti=b},
na(a,b){return new A.b3(a.j("@<0>").a1(b).j("b3<1,2>"))},
cD(a,b,c){return b.j("@<0>").a1(c).j("jr<1,2>").a(A.m8(a,new A.b3(b.j("@<0>").a1(c).j("b3<1,2>"))))},
t(a,b){return new A.b3(a.j("@<0>").a1(b).j("b3<1,2>"))},
js(a){return new A.ck(a.j("ck<0>"))},
a4(a){return new A.ck(a.j("ck<0>"))},
jZ(){var s=Object.create(null)
s["<non-identifier-key>"]=s
delete s["<non-identifier-key>"]
return s},
nb(a,b,c){var s=A.na(b,c)
a.Z(0,new A.fe(s,b,c))
return s},
dg(a,b){var s,r,q=A.js(b)
for(s=a.length,r=0;r<a.length;a.length===s||(0,A.l)(a),++r)q.k(0,b.a(a[r]))
return q},
kw(a,b){var s=A.js(b)
s.C(0,a)
return s},
iq(a){var s,r
if(A.k9(a))return"{...}"
s=new A.bh("")
try{r={}
B.a.k($.aQ,a)
s.a+="{"
r.a=!0
a.Z(0,new A.ir(r,s))
s.a+="}"}finally{if(0>=$.aQ.length)return A.d($.aQ,-1)
$.aQ.pop()}r=s.a
return r.charCodeAt(0)==0?r:r},
ck:function ck(a){var _=this
_.a=0
_.f=_.e=_.d=_.c=_.b=null
_.r=0
_.$ti=a},
eY:function eY(a){this.a=a
this.c=this.b=null},
dH:function dH(a,b,c){var _=this
_.a=a
_.b=b
_.d=_.c=null
_.$ti=c},
fe:function fe(a,b,c){this.a=a
this.b=b
this.c=c},
Z:function Z(){},
ak:function ak(){},
ir:function ir(a,b){this.a=a
this.b=b},
e0:function e0(){},
cJ:function cJ(){},
dC:function dC(){},
bQ:function bQ(){},
dV:function dV(){},
cR:function cR(){},
q3(a,b){var s,r,q,p=null
try{p=JSON.parse(a)}catch(r){s=A.aE(r)
q=A.kp(String(s),null,null)
throw A.b(q)}q=A.j1(p)
return q},
j1(a){var s
if(a==null)return null
if(typeof a!="object")return a
if(!Array.isArray(a))return new A.eW(a,Object.create(null))
for(s=0;s<a.length;++s)a[s]=A.j1(a[s])
return a},
pu(a,b,c){var s,r,q,p,o,n=c-b
if(n<=4096)s=$.mA()
else s=new Uint8Array(n)
for(r=a.length,q=0;q<n;++q){p=b+q
if(!(p<r))return A.d(a,p)
o=a[p]
if((o&255)!==o)o=255
s[q]=o}return s},
pt(a,b,c,d){var s=a?$.mz():$.my()
if(s==null)return null
if(0===c&&d===b.length)return A.lM(s,b)
return A.lM(s,b.subarray(c,d))},
lM(a,b){var s,r
try{s=a.decode(b)
return s}catch(r){}return null},
kt(a,b,c){return new A.db(a,b)},
pH(a){return a.eY()},
p6(a,b){return new A.iD(a,[],A.qf())},
p7(a,b,c){var s,r=new A.bh(""),q=A.p6(r,b)
q.b0(a)
s=r.a
return s.charCodeAt(0)==0?s:s},
pv(a){switch(a){case 65:return"Missing extension byte"
case 67:return"Unexpected extension byte"
case 69:return"Invalid UTF-8 byte"
case 71:return"Overlong encoding"
case 73:return"Out of unicode range"
case 75:return"Encoded surrogate"
case 77:return"Unfinished UTF-8 octet sequence"
default:return""}},
eW:function eW(a,b){this.a=a
this.b=b
this.c=null},
eX:function eX(a){this.a=a},
iN:function iN(){},
iM:function iM(){},
cv:function cv(){},
eg:function eg(){},
ei:function ei(){},
db:function db(a,b){this.a=a
this.b=b},
es:function es(a,b){this.a=a
this.b=b},
er:function er(){},
fc:function fc(a){this.b=a},
fb:function fb(a){this.a=a},
iE:function iE(){},
iF:function iF(a,b){this.a=a
this.b=b},
iD:function iD(a,b,c){this.c=a
this.a=b
this.b=c},
eQ:function eQ(){},
iw:function iw(){},
iO:function iO(a){this.b=0
this.c=a},
eR:function eR(a){this.a=a},
iL:function iL(a){this.a=a
this.b=16
this.c=0},
N(a,b,c,d){var s,r=c?J.jo(a,d):J.kr(a,d)
if(a!==0&&b!=null)for(s=0;s<r.length;++s)r[s]=b
return r},
ff(a,b,c){var s,r=A.c([],c.j("o<0>"))
for(s=J.ao(a);s.p();)B.a.k(r,c.a(s.gu()))
if(b)return r
r.$flags=1
return r},
n(a,b){var s,r
if(Array.isArray(a))return A.c(a.slice(0),b.j("o<0>"))
s=A.c([],b.j("o<0>"))
for(r=J.ao(a);r.p();)B.a.k(s,r.gu())
return s},
nc(a,b,c){var s,r=J.jo(a,c)
for(s=0;s<a;++s)B.a.n(r,s,b.$1(s))
return r},
S(a,b){var s=A.ff(a,!1,b)
s.$flags=3
return s},
bv(a,b,c){var s,r,q,p,o
A.bu(b,"start")
s=c==null
r=!s
if(r){q=c-b
if(q<0)throw A.b(A.at(c,b,null,"end",null))
if(q===0)return""}if(Array.isArray(a)){p=a
o=p.length
if(s)c=o
return A.lw(b>0||c<o?p.slice(b,c):p)}if(t.bm.b(a))return A.p3(a,b,c)
if(r)a=J.mT(a,c)
if(b>0)a=J.mS(a,b)
s=A.n(a,t.S)
return A.lw(s)},
p3(a,b,c){var s=a.length
if(b>=s)return""
return A.oZ(a,b,c==null||c>s?s:c)},
jX(a,b,c){var s=J.ao(b)
if(!s.p())return a
if(c.length===0){do a+=A.F(s.gu())
while(s.p())}else{a+=A.F(s.gu())
while(s.p())a=a+c+A.F(s.gu())}return a},
n2(){return new A.c6(Date.now(),0,!1)},
n3(a){var s=Math.abs(a),r=a<0?"-":""
if(s>=1000)return""+a
if(s>=100)return r+"0"+s
if(s>=10)return r+"00"+s
return r+"000"+s},
ko(a){if(a>=100)return""+a
if(a>=10)return"0"+a
return"00"+a},
eh(a){if(a>=10)return""+a
return"0"+a},
n4(a,b,c){var s,r
for(s=0;s<3;++s){r=a[s]
if(r.b===b)return r}throw A.b(A.kg(b,"name","No enum value with that name"))},
ej(a){if(typeof a=="number"||A.k4(a)||a==null)return J.e9(a)
if(typeof a=="string")return JSON.stringify(a)
return A.lv(a)},
eb(a){return new A.ea(a)},
aR(a){return new A.bg(!1,null,null,a)},
kg(a,b,c){return new A.bg(!0,a,b,c)},
kh(a,b,c){return a},
p_(a){var s=null
return new A.cL(s,s,!1,s,s,a)},
lx(a,b){return new A.cL(null,null,!0,a,b,"Value not in range")},
at(a,b,c,d,e){return new A.cL(b,c,!0,a,d,"Invalid value")},
ce(a,b,c){if(0>a||a>c)throw A.b(A.at(a,0,c,"start",null))
if(b!=null){if(a>b||b>c)throw A.b(A.at(b,a,c,"end",null))
return b}return c},
bu(a,b){if(a<0)throw A.b(A.at(a,0,null,b,null))
return a},
jl(a,b,c,d){return new A.ek(b,!0,a,d,"Index out of range")},
aN(a){return new A.dD(a)},
lA(a){return new A.eO(a)},
jW(a){return new A.cM(a)},
ab(a){return new A.ef(a)},
kp(a,b,c){return new A.d6(a,b,c)},
n6(a,b,c){var s,r
if(A.k9(a)){if(b==="("&&c===")")return"(...)"
return b+"..."+c}s=A.c([],t.s)
B.a.k($.aQ,a)
try{A.q1(a,s)}finally{if(0>=$.aQ.length)return A.d($.aQ,-1)
$.aQ.pop()}r=A.jX(b,t.hf.a(s),", ")+c
return r.charCodeAt(0)==0?r:r},
jm(a,b,c){var s,r
if(A.k9(a))return b+"..."+c
s=new A.bh(b)
B.a.k($.aQ,a)
try{r=s
r.a=A.jX(r.a,a,", ")}finally{if(0>=$.aQ.length)return A.d($.aQ,-1)
$.aQ.pop()}s.a+=c
r=s.a
return r.charCodeAt(0)==0?r:r},
q1(a,b){var s,r,q,p,o,n,m,l=a.gD(a),k=0,j=0
for(;;){if(!(k<80||j<3))break
if(!l.p())return
s=A.F(l.gu())
B.a.k(b,s)
k+=s.length+2;++j}if(!l.p()){if(j<=5)return
if(0>=b.length)return A.d(b,-1)
r=b.pop()
if(0>=b.length)return A.d(b,-1)
q=b.pop()}else{p=l.gu();++j
if(!l.p()){if(j<=4){B.a.k(b,A.F(p))
return}r=A.F(p)
if(0>=b.length)return A.d(b,-1)
q=b.pop()
k+=r.length+2}else{o=l.gu();++j
for(;l.p();p=o,o=n){n=l.gu();++j
if(j>100){for(;;){if(!(k>75&&j>3))break
if(0>=b.length)return A.d(b,-1)
k-=b.pop().length+2;--j}B.a.k(b,"...")
return}}q=A.F(p)
r=A.F(o)
k+=r.length+q.length+4}}if(j>b.length+2){k+=5
m="..."}else m=null
for(;;){if(!(k>80&&b.length>3))break
if(0>=b.length)return A.d(b,-1)
k-=b.pop().length+2
if(m==null){k+=5
m="..."}}if(m!=null)B.a.k(b,m)
B.a.k(b,q)
B.a.k(b,r)},
cd(a,b,c,d,e,f){var s
if(B.e===c){s=J.U(a)
b=J.U(b)
return A.dA(A.a9(A.a9($.cY(),s),b))}if(B.e===d){s=J.U(a)
b=J.U(b)
c=J.U(c)
return A.dA(A.a9(A.a9(A.a9($.cY(),s),b),c))}if(B.e===e){s=J.U(a)
b=J.U(b)
c=J.U(c)
d=J.U(d)
return A.dA(A.a9(A.a9(A.a9(A.a9($.cY(),s),b),c),d))}if(B.e===f){s=J.U(a)
b=J.U(b)
c=J.U(c)
d=J.U(d)
e=J.U(e)
return A.dA(A.a9(A.a9(A.a9(A.a9(A.a9($.cY(),s),b),c),d),e))}s=J.U(a)
b=J.U(b)
c=J.U(c)
d=J.U(d)
e=J.U(e)
f=J.U(f)
f=A.dA(A.a9(A.a9(A.a9(A.a9(A.a9(A.a9($.cY(),s),b),c),d),e),f))
return f},
oQ(a){var s,r,q=$.cY()
for(s=a.length,r=0;r<a.length;a.length===s||(0,A.l)(a),++r)q=A.a9(q,J.U(a[r]))
return A.dA(q)},
c6:function c6(a,b,c){this.a=a
this.b=b
this.c=c},
eT:function eT(){},
Q:function Q(){},
ea:function ea(a){this.a=a},
dB:function dB(){},
bg:function bg(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.d=d},
cL:function cL(a,b,c,d,e,f){var _=this
_.e=a
_.f=b
_.a=c
_.b=d
_.c=e
_.d=f},
ek:function ek(a,b,c,d,e){var _=this
_.f=a
_.a=b
_.b=c
_.c=d
_.d=e},
dD:function dD(a){this.a=a},
eO:function eO(a){this.a=a},
cM:function cM(a){this.a=a},
ef:function ef(a){this.a=a},
eF:function eF(){},
dz:function dz(){},
iA:function iA(a){this.a=a},
d6:function d6(a,b,c){this.a=a
this.b=b
this.c=c},
m:function m(){},
b6:function b6(a,b,c){this.a=a
this.b=b
this.$ti=c},
dv:function dv(){},
D:function D(){},
bO:function bO(a){this.a=a},
eI:function eI(a){var _=this
_.a=a
_.c=_.b=0
_.d=-1},
bh:function bh(a){this.a=a},
md(a,b,c){A.qb(c,t.o,"T","max")
return Math.max(c.a(a),c.a(b))},
iB:function iB(){},
a:function a(a){this.a=a},
f5:function f5(a,b){this.a=a
this.b=b
this.c=0},
ec:function ec(a,b){var _=this
_.a=a
_.b=b
_.d=_.c=0},
oL(a,b){var s,r,q,p,o,n,m,l,k,j,i,h,g=A.oD(b),f=A.oM(a),e=A.n(new A.bO(f),t.al.j("m.E"))
e.$flags=1
s=A.ox(e,b,g)
r=new A.ec(A.c([],t.t),new A.bh(""))
e=g.a
A.oI(r,e,s.a,s.b)
for(q=s.c.ch,p=q.length,o=0;o<q.length;q.length===p||(0,A.l)(q),++o)A.oJ(r,q[o])
n=r.aE()
m=A.ow(f,e)
l=m.a
e=l.length
k=m.b
p=n.length
j=A.oB(r.gv(0),p,k,e)
l=j?l:n
i=j?k:r.gv(0)
A.lp(l,i)
if(j)r.gv(0)
else{h=A.q(q)
q=A.n(new A.r(q,h.j("z(1)").a(A.qC()),h.j("r<1,z>")),t.N)
q.push("MCOtxt candidate: "+r.gv(0)+" bits / "+p+" bytes")
q.push("RAW_UTF8 candidate: "+k+" bits / "+e+" bytes")
q.push("Selected: MCOtxt")}r.gv(0)
return new A.il(l,i)},
lp(b0,b1){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8={},a9=new A.f5(b0,b1)
if(b1>b0.length*8)A.k(B.wB)
s=A.lo(a9)
if(s!==1)throw A.b(A.ds(B.cx,"Unsupported MCOtxt version "+s))
r=A.lo(a9)
q=A.oE(a9)
if(q.a===B.d2)return new A.eB(A.oF(a9))
p=A.oC(r)
o=q.b
n=q.c
if(p.aU(o))m=n!=null&&!p.aU(n)
else m=!0
if(m)throw A.b(B.wc)
a8.a=o
a8.b=B.G
a8.c=null
a8.d=a8.e=!1
l=A.c([],t.t)
k=new A.ih(A.c([],t.J))
j=new A.ij(a8,p)
i=new A.ik(a8,l,k)
h=new A.ii(a8)
for(m=p.d,g=n==null;b1-a9.c>0;){if(a9.i(1)===0){f=A.oG(a9)
e=j.$0()
d=e.cA(a8.b,a8.c)
c=J.v(d)
if(f>=c.gm(d))throw A.b(B.wg)
i.$2(e,c.l(d,f))
continue}if(a9.i(1)===0){b=a9.i(5)
e=j.$0()
if(b>=32||b>=e.d.length)throw A.b(B.wh)
c=e.d
if(!(b<c.length))return A.d(c,b)
i.$2(e,c[b])
continue}if(a9.i(1)===0){h.$0()
a=a9.i(5)
if(a>=32)throw A.b(B.ww)
a0=B.c4[a]
B.a.k(l,a0)
a1=A.lY(a0,a8.b,a8.c)
a8.b=a1.a
a8.c=a1.b
k.$1(B.cK)
continue}if(a9.i(1)===0){a2=a9.i(5)
e=j.$0()
if(a2>=32||a2>=e.e.length)throw A.b(B.wi)
c=e.e
if(!(a2<c.length))return A.d(c,a2)
i.$2(e,c[a2])
continue}if(a9.i(1)===0){if(a8.e)throw A.b(B.we)
a8.e=!0
continue}if(a9.i(1)===0){h.$0()
if(g)throw A.b(B.wu)
c=a8.a
if(c==o)a8.a=n
else if(c===n)a8.a=o
else throw A.b(B.wj)
a8.c=null
a8.b=B.G
continue}h.$0()
switch(a9.i(3)){case 0:a3=a9.i(8)
a4=A.jU(a3)
if(a3===255||a4==null)throw A.b(B.wn)
c=m.l(0,a4)
c=c!=null||null
if(c!==!0)throw A.b(B.ws)
a8.a=a4
a8.c=null
a8.b=B.G
break
case 1:a8.c=null
a8.b=B.G
break
case 2:a5=a9.i(5)+1
a6=new Uint8Array(a5)
for(a7=0;a7<a5;++a7)a6[a7]=a9.i(8)
B.a.C(l,new A.bO(A.oz(a6)))
a8.c=null
a8.b=B.G
break
case 3:a8.d=!a8.d
break
default:throw A.b(B.wd)}}if(a8.e)throw A.b(B.wr)
return new A.eB(A.bv(l,0,null))},
ox(a,b,c){var s,r,q,p,o,n,m,l=c.c,k=A.q(l),j=k.j("r<1,aj>")
l=A.n(new A.r(l,k.j("aj(1)").a(new A.id()),j),j.j("p.E"))
l.$flags=1
s=l
l=A.n(s,t.cS)
l.push(null)
for(k=s.length,r=null,q=0;q<k;++q){p=s[q]
for(j=l.length,o=0;o<l.length;l.length===j||(0,A.l)(l),++o){n=l[o]
if(n!=null&&n===p)continue
m=A.oA(a,p,n,c)
if(r==null||m.ew(r))r=m}}r.toString
return r},
oA(a,b,c,d){var s
if(d.aU(b))s=c!=null&&!d.aU(c)
else s=!0
if(s)throw A.b(B.wv)
return new A.ix(b,c,new A.iG(a,b,c,d,A.t(t.N,t.fr)).aG(0,b,B.R))},
ow(a,b){var s,r,q,p=new Uint8Array(A.aD(B.al.az(a))),o=new A.bh(""),n=new A.ec(A.c([],t.t),o)
A.ig(n,1)
A.ig(n,b)
n.h(7,3)
n.h(1,3)
n.h(0,4)
n.gv(0)
for(s=p.length,r=0;r<s;++r)n.h(p[r],8)
q=n.gv(0)
s=n.aE()
o=o.a
return new A.iH(s,q,o.charCodeAt(0)==0?o:o,p)},
oB(a,b,c,d){if(d!==b)return d<b
if(c!==a)return c<a
return!1},
jS(a){var s=a==null?null:a.ga8()
return s==null?255:s},
eA(a,b){var s
if(A.lq(a.ga8())!=null)s=A.lq(b==null?null:b.ga8())!=null
else s=!1
return s},
oI(a,b,c,d){var s
A.ig(a,1)
A.ig(a,b)
if(A.eA(c,d)){a.h(c.ga8(),3)
s=d==null?null:d.ga8()
a.h(s==null?7:s,3)
return}a.h(7,3)
a.h(0,3)
a.h(c.ga8(),8)
a.h(A.jS(d),8)},
oE(a){var s,r,q,p,o,n=a.i(3),m=a.i(3)
if(n!==7){s=A.jT(n)
if(s==null)throw A.b(B.wy)
r=A.jT(m)
if(m!==7&&r==null)throw A.b(B.wz)
return new A.dI(B.d1,s,r)}if(m===1)return B.xR
if(m!==0)throw A.b(B.wk)
q=a.i(8)
p=a.i(8)
if(q===255)throw A.b(B.wo)
s=A.jU(q)
r=A.jU(p)
if(s!=null)o=p!==255&&r==null
else o=!0
if(o)throw A.b(B.wb)
return new A.dI(B.d1,s,r)},
ig(a,b){if(b>262)throw A.b(A.ds(B.Q,"MCOtxt header field "+b+" is out of range"))
if(b<7){a.h(b,3)
return}a.h(7,3)
a.h(b-7,8)},
lo(a){var s=a.i(3)
if(s!==7)return s
return 7+a.i(8)},
oD(a){var s=$.kd()
s=s.l(0,new A.Y(s,A.w(s).j("Y<1>")).aD(0,B.d4))
s.toString
return s},
oC(a){var s=$.kd().l(0,a)
if(s==null)throw A.b(A.ds(B.cz,"MCOtxt model generation "+a+" is not available in this build"))
return s},
oF(a){var s,r,q,p,o
if(a.i(4)!==0)throw A.b(B.wA)
q=a.b-a.c
if(B.b.a0(q,8)!==0)throw A.b(B.wC)
q=B.b.t(q,8)
s=new Uint8Array(q)
for(p=0;p<J.J(s);++p)J.cZ(s,p,a.i(8))
try{q=B.ak.by(s,!1)
return q}catch(o){q=A.aE(o)
if(q instanceof A.d6){r=q
throw A.b(A.ds(B.b_,"Invalid MCOtxt RAW_UTF8 bytes: "+r.a))}else throw o}},
oz(a){var s,r,q
try{r=B.ak.by(a,!1)
return r}catch(q){r=A.aE(q)
if(r instanceof A.d6){s=r
throw A.b(A.ds(B.w5,"Invalid MCOtxt UTF8_RUN bytes: "+s.a))}else throw q}},
oy(a){var s,r,q
t.ej.a(a)
switch(a.a.a){case 0:return"TOP4("+a.b+")"
case 1:return"PRIMARY("+a.b+")"
case 2:return"PUNCT("+a.b+")"
case 3:return"EXTENSION("+a.b+")"
case 4:return"SHIFT"
case 5:return"TOGGLE_LANGUAGE"
case 6:return"SWITCH_OTHER_LANGUAGE("+a.b+")"
case 7:return"RESET_CONTEXT"
case 8:return"TOGGLE_CASE_MODE"
case 9:s=a.c
if(s==null)s=new Uint8Array(0)
r=A.ay(s)
r=new A.r(s,r.j("z(Z.E)").a(new A.ie()),r.j("r<Z.E,z>")).ad(0," ")
q=a.d
return"UTF8_RUN(len="+s.length+", text="+B.H.aA(q==null?"":q,null)+", bytes="+r.toUpperCase()+")"}},
oH(a){if(a===0)return 2
if(a===1)return 3
if(a===2||a===3)return 4
throw A.b(B.cB)},
oG(a){if(a.i(1)===0)return 0
if(a.i(1)===0)return 1
return a.i(1)===0?2:3},
oK(a,b){switch(b){case 0:a.h(0,2)
break
case 1:a.h(2,3)
break
case 2:a.h(6,4)
break
case 3:a.h(7,4)
break
default:throw A.b(B.cB)}},
oJ(a,b){var s,r,q
switch(b.a.a){case 0:A.oK(a,b.b)
break
case 1:a.h(2,2)
a.h(b.b,5)
break
case 2:a.h(6,3)
a.h(b.b,5)
break
case 3:a.h(14,4)
a.h(b.b,5)
break
case 4:a.h(30,5)
break
case 5:a.h(62,6)
break
case 6:a.h(63,6)
a.h(0,3)
a.h(b.b,8)
break
case 7:a.h(63,6)
a.h(1,3)
break
case 8:a.h(63,6)
a.h(3,3)
break
case 9:s=b.c
if(s!=null){r=s.length
r=r===0||r>32}else r=!0
if(r)throw A.b(B.wm)
a.h(63,6)
a.h(2,3)
r=s.length
a.h(r-1,5)
for(q=0;q<r;++q)a.h(s[q],8)
break}},
lY(a,b,c){var s
if(a===32){if(b===B.aj){c.toString
s=new A.cO(B.aj,c)}else s=B.R
return s}if(a===10)return B.R
return B.xT},
p9(a,b,c,d){var s,r,q,p,o,n,m,l=null,k=a.bE(b)
if(k==null)return l
if(d&&a.y.l(0,k)==null)return l
s=J.mR(a.cA(c.a,c.b),k)
if(s>=0){r=A.oH(s)
q=A.c([],t.F)
if(d)q.push(B.b5)
q.push(new A.al(B.xU,s,l,l))
p=d?5:0
o=d?1:0
return new A.dW(q,r+p,k,1,0,0,o)}n=a.z.l(0,k)
if(n!=null){q=A.c([],t.F)
if(d)q.push(B.b5)
q.push(new A.al(B.xV,n,l,l))
p=d?5:0
o=d?1:0
return new A.dW(q,p+7,k,0,1,0,o)}m=a.Q.l(0,k)
if(m!=null){q=A.c([],t.F)
if(d)q.push(B.b5)
q.push(new A.al(B.xX,m,l,l))
p=d?5:0
o=d?1:0
return new A.dW(q,p+9,k,0,0,1,o)}return l},
p4(b0,b1){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8=A.c([],t.t),a9=A.c([],t.u)
for(s=0;s<b0.length;++s){r=A.p5(b0[s],b1)
if(r==null)continue
B.a.k(a8,s)
B.a.k(a9,r)}if(a8.length===0)return B.xQ
q=t.e3
p=A.c([B.xP,null],q)
o=A.c([],t.c5)
for(n=t.eH,m=0;l=a8.length,m<l;++m,p=j){if(!(m<a9.length))return A.d(a9,m)
k=a9[m]
j=A.c([null,null],q)
i=A.c([null,null],n)
for(h=0;h<=1;++h){g=p[h]
if(g==null)continue
for(l=g.c,f=g.b,e=g.a,d=0;d<=1;++d){c=h!==d
b=k!==(d===1)
a=c?9:0
a0=b?5:0
a1=c?1:0
a2=b?1:0
a3=new A.dF(e+a+a0,f+a1,l+a2)
if(A.lW(a3,j[d])){B.a.n(j,d,a3)
B.a.n(i,d,new A.dG(h,c,b))}}}B.a.k(o,i)}q=p[0]
q.toString
a4=A.lW(q,p[1])?0:1
q=t.S
a5=A.a4(q)
a6=A.a4(q)
for(m=l-1;m>=0;--m){if(!(m<o.length))return A.d(o,m)
q=o[m]
if(!(a4>=0&&a4<2))return A.d(q,a4)
a7=q[a4]
if(a7.b){if(!(m<a8.length))return A.d(a8,m)
a5.k(0,a8[m])}if(a7.c){if(!(m<a8.length))return A.d(a8,m)
a6.k(0,a8[m])}a4=a7.a}return new A.eS(a5,a6)},
p5(a,b){var s,r,q,p,o
for(s=b.c,r=s.length,q=0;q<r;++q){p=s[q]
o=p.bE(a)
if(o==null)continue
if(p.y.l(0,o)==null)continue
return o!==a}return null},
lW(a,b){var s,r
if(b==null)return!0
s=a.a
r=b.a
if(s!==r)return s<r
s=a.b
r=b.b
if(s!==r)return s<r
return a.c<b.c},
p8(a,b){var s,r=t.fr
r.a(a)
r.a(b)
r=a.d
s=b.d
if(r!==s)return B.b.B(s,r)
r=a.a
s=b.a
if(r!==s)return B.b.B(r,s)
r=a.b
s=b.b
if(r!==s)return B.b.B(r,s)
r=a.c
s=b.c
if(r!==s)return B.b.B(r,s)
r=a.y
s=b.y
if(r!==s)return B.b.B(s,r)
r=a.e
s=b.e
if(r!==s)return B.b.B(r,s)
return 0},
ih:function ih(a){this.a=a},
ij:function ij(a,b){this.a=a
this.b=b},
ik:function ik(a,b,c){this.a=a
this.b=b
this.c=c},
ii:function ii(a){this.a=a},
id:function id(){},
ie:function ie(){},
dJ:function dJ(a,b){this.a=a
this.b=b},
dI:function dI(a,b,c){this.a=a
this.b=b
this.c=c},
iH:function iH(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.d=d},
cO:function cO(a,b){this.a=a
this.b=b},
iG:function iG(a,b,c,d,e){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e
_.f=$},
eS:function eS(a,b){this.a=a
this.b=b},
dF:function dF(a,b,c){this.a=a
this.b=b
this.c=c},
dG:function dG(a,b,c){this.a=a
this.b=b
this.c=c},
ix:function ix(a,b,c){this.a=a
this.b=b
this.c=c},
b8:function b8(a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e
_.f=f
_.r=g
_.w=h
_.x=i
_.y=j
_.z=k
_.Q=l
_.as=m
_.at=n
_.ax=o
_.ay=p
_.ch=q
_.CW=r},
dW:function dW(a,b,c,d,e,f,g){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e
_.f=f
_.r=g},
aX:function aX(a,b){this.a=a
this.b=b},
al:function al(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.d=d},
iP:function iP(a,b,c){this.a=a
this.b=b
this.c=c},
ds(a,b){return new A.H(a,b)},
a8:function a8(a,b){this.a=a
this.b=b},
H:function H(a,b){this.a=a
this.b=b},
eC:function eC(a){this.d=a},
il:function il(a,b){this.b=a
this.c=b},
eB:function eB(a){this.a=a},
jT(a){var s=null
switch(a){case 0:s=B.cC
break
case 1:s=B.cD
break
case 2:s=B.cE
break
case 3:s=B.cF
break
case 4:s=B.cG
break
case 5:s=B.cH
break
case 6:s=B.cI
break
case 7:break
default:break}return s},
lr(a){var s
switch(a.a){case 0:s=B.wE
break
case 1:s=B.wF
break
case 2:s=B.wG
break
case 3:s=B.wH
break
case 4:s=B.wI
break
case 5:s=B.wJ
break
case 6:s=B.wK
break
default:s=null}return s},
cH(a,b,c,d,e,f,g,a0){var s,r,q,p,o,n,m=t.S,l=A.S(c,m),k=A.S(a,m),j=A.S(e,m),i=A.S(d,m),h=A.q(f)
h=A.S(new A.r(f,h.j("@(1)").a(new A.im()),h.j("r<1,@>")),t.L)
s=A.kn(g,m,m)
r=t.cp
r=A.t(r,r)
for(q=g.gbA(),q=q.gD(q);q.p();){p=q.gu()
r.n(0,p.b,p.a)}r=A.kn(r,m,m)
q=A.t(m,m)
for(o=0;o<32;++o)q.n(0,c[o],o)
p=A.t(m,m)
for(n=a.length,o=0;o<n;++o)p.n(0,a[o],o)
m=A.t(m,m)
for(o=0;o<32;++o)m.n(0,c[o],o)
for(o=0;o<n;++o)m.n(0,a[o],32+o)
m=new A.aM(b,l,k,h,j,i,s,r,q,p,m)
m.cJ(a,b,c,d,e,f,g,a0)
return m},
aj:function aj(a,b){this.a=a
this.b=b},
aB:function aB(a,b){this.a=a
this.b=b},
aM:function aM(a,b,c,d,e,f,g,h,i,j,k){var _=this
_.a=a
_.d=b
_.e=c
_.f=d
_.r=e
_.w=f
_.x=g
_.y=h
_.z=i
_.Q=j
_.as=k},
im:function im(){},
io:function io(){},
cI:function cI(a,b){this.a=a
this.b=b},
oN(a,b){var s,r,q,p,o=t.w
A.S(a,o)
s=A.q(a)
s=A.S(new A.a3(a,s.j("x(1)").a(new A.ip()),s.j("a3<1>")),o)
r=A.t(t.c2,o)
for(q=0;q<7;++q){p=a[q]
r.n(0,p.a,p)}o=A.t(t.S,o)
for(q=0;q<7;++q){p=a[q]
o.n(0,p.a.ga8(),p)}if(b>262)A.k(A.kg(b,"generation","MCOtxt model generation must be 0..262"))
return new A.eD(b,s,r)},
jU(a){if(a===255)return null
return A.jT(a)},
lq(a){if(a==null||a===255)return 7
return a<=6?a:null},
oM(a){var s,r,q,p,o,n,m=A.mh(a,"\r\n","\n")
m=A.n(new A.bO(A.mh(m,"\r","\n")),t.al.j("m.E"))
m.$flags=1
s=m
r=A.c([],t.t)
for(q=0;m=s.length,q<m;++q){p=q+1
if(p<m){m=s[q]
o=s[p]
n=$.mn().l(0,(m<<21|o)>>>0)
if(n!=null){B.a.k(r,n)
q=p
continue}}if(!(q<s.length))return A.d(s,q)
B.a.k(r,s[q])}return A.bv(r,0,null)},
eD:function eD(a,b,c){this.a=a
this.c=b
this.d=c},
ip:function ip(){},
kx(a){var s
if(A.O(a))return A.jt(a,B.m,"black")
s=3
switch(a.a){case 0:s=1
break
case 1:break
case 2:s=2
break
case 8:s=7
break
case 3:s=2
break
case 6:s=15
break
case 4:break
case 7:s=31
break
case 5:s=7
break
default:s=A.k(A.az("Palette profile "+a.q(0)+" is not fixed"))}return s},
ad(a){var s
if(A.O(a))return A.jt(a,B.k,"white")
s=0
switch(a.a){case 0:break
case 1:break
case 2:break
case 8:break
case 3:break
case 6:break
case 4:break
case 7:break
case 5:break
default:s=A.k(A.az("Palette profile "+a.q(0)+" is not fixed"))}return s},
di(a){var s
if(A.O(a))return A.ng(a)
switch(a.a){case 0:s=B.qO
break
case 1:s=B.rh
break
case 2:s=B.qR
break
case 8:s=B.rt
break
case 3:s=B.rx
break
case 6:s=B.qX
break
case 4:s=B.r1
break
case 7:s=B.rj
break
case 5:s=B.qB
break
default:s=A.k(A.az("Palette profile "+a.q(0)+" is not fixed"))}return s},
bq(a){var s
switch(a.a){case 9:s=B.rw
break
case 10:s=B.qV
break
case 11:s=B.re
break
case 12:s=B.rs
break
case 13:s=B.qQ
break
case 14:s=B.rn
break
case 15:s=B.qT
break
default:s=A.k(A.az("Palette profile "+a.q(0)+" is not dynamic"))}return s},
ng(a){return $.nd.a7(a,new A.fi(a))},
cE(a,b){if(!A.O(a))return null
if(b<0||b>=512)return null
return A.ne(a).l(0,b)},
ju(a,b){var s=A.bq(a)
if(b<0||b>=s.length)throw A.b(A.ar("Dynamic palette color id out of range: "+b))
if(!(b>=0&&b<s.length))return A.d(s,b)
return s[b]},
ne(a){return $.nf.a7(a,new A.fg(a))},
jt(a,b,c){var s,r,q,p=b.a,o=A.bq(a)
for(s=o.length,r=0;r<s;++r){q=o[r]
if(!(q<512))return A.d(B.U,q)
if(B.U[q].a===p)return q}throw A.b(A.az("Dynamic palette "+a.q(0)+" has no "+c+" color"))},
fi:function fi(a){this.a=a},
fh:function fh(){},
fg:function fg(a){this.a=a},
O(a){var s
A:{s=B.cR===a||B.cM===a||B.cN===a||B.cO===a||B.cP===a||B.cQ===a||B.l===a
break A}return s},
f7(a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,a0,a1,a2,a3,a4){return new A.b1(r,a2,p,a1,j,k,f,h,i,g,e,b,a3,s,c,l,n,o,a4,d,a0,a,q,m)},
az(a){return new A.i(a)},
ar(a){return new A.f(a)},
jv(a,b,c){return new A.dj(a)},
a0:function a0(a,b){this.a=a
this.b=b},
aS:function aS(a,b){this.a=a
this.b=b},
bP:function bP(a,b){this.a=a
this.b=b},
dh:function dh(a,b){this.a=a
this.b=b},
et:function et(a,b,c,d,e){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e},
b1:function b1(a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,a0,a1,a2,a3,a4){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e
_.f=f
_.r=g
_.w=h
_.x=i
_.y=j
_.z=k
_.Q=l
_.as=m
_.at=n
_.ax=o
_.ay=p
_.ch=q
_.CW=r
_.cx=s
_.cy=a0
_.db=a1
_.dx=a2
_.dy=a3
_.fr=a4},
fj:function fj(a){this.a=a},
aU:function aU(){},
i:function i(a){this.a=a},
f:function f(a){this.a=a},
dj:function dj(a){this.a=a},
ky(){var s=t.N,r=t.L
return new A.fk(new A.f0(A.t(s,t.fE)),A.t(t.fL,t.aG),A.t(s,t.W),A.t(t.dg,r),A.t(r,t.bh),A.t(t.R,t.Q))},
nL(a){var s
switch(a){case 1:s=1
break
case 2:s=2
break
default:s=0
break}return s},
jG(a,b){if(a)return B.c7
return b?B.c3:B.bZ},
jJ(a,b){if(a)return B.c7
return b?B.r6:B.bZ},
dm(a,b){if(b||a)return B.F
return B.bX},
h3(a,b,c){var s,r=A.c([],t.fR)
for(s=J.ao(b);s.p();)r.push(A.nO(a,s.gu(),c))
return r},
nO(a,b,c){var s,r,q,p,o,n=A.kN(a,b),m=A.c([],t.q)
for(s=!c,r=b.c,q=b.d,p=0;p<4;++p){o=B.F[p]
m.push(!s||o!==B.b3?A.jK(n,r,q,o):B.n)}return new A.cU(b,n,m)},
oe(a,b,c){a.h(b.a,5)
if(!A.K(b))a.h(c.a,2)},
le(a,b,c){var s=b.c,r=b.d
if(s==null||r==null)throw A.b(B.tc)
if(c)a.h(31,5)
A.oe(a,s,r)},
l3(a,b,c){var s,r,q=a.e
if(q!=null){s=q.length
r=a.a
s=s!==(r==null?null:r.length)}else s=!0
if(s)throw A.b(B.t0)
if(!(b<q.length))return A.d(q,b)
return q[b]},
kA(a){if(a>=16)throw A.b(A.ar("Unknown MCOimg v3 algorithm "+a))
if(!(a<16))return A.d(B.af,a)
return B.af[a]},
nv(a){if(a>=8)throw A.b(A.ar("Unknown MCOimg v3 container "+a))
if(!(a<8))return A.d(B.c6,a)
return B.c6[a]},
nu(a,b){var s=a.a
if(s>=8)throw A.b(B.cg)
if(b<0||b>31)throw A.b(B.ck)
return(s<<5|b)>>>0},
o5(a,b){var s
A:{if(B.Y===a||B.L===a||B.ah===a||B.Z===a){s=A.kA(b)
break A}if(B.M===a||B.N===a||B.a_===a||B.a0===a){s=B.C
break A}s=null}return s},
ev(a,b,c,d,e,f){var s,r,q=f.a
if(q>=4)A.k(B.tm)
s=b.e!=null?128:0
r=e?64:0
a.am()
B.a.k(a.a,(s|r|q<<4|b.c.a)&255)
A.lb(a,b.a,b.b)
q=c.a
if(q>=8)A.k(B.cg)
if(d<0||d>31)A.k(B.ck)
a.h((q<<5|d)>>>0,8)},
lb(a,b,c){var s
A.jL(b,c,!1)
s=b===c
if(s&&b<=64){a.h(0,2)
a.h(b-1,6)
return}if(b<=32&&c<=32){a.h(1,2)
a.h(b-1,5)
a.h(c-1,5)
return}if(b<=64&&c<=64){a.h(2,2)
a.h(b-1,6)
a.h(c-1,6)
return}a.h(3,2)
if(s){a.h(0,1)
a.h(b-1,8)
return}a.h(1,1)
a.h(b-1,8)
a.h(c-1,8)},
nQ(a){var s,r,q=a.i(2),p=A.bS(),o=A.bS()
switch(q){case 0:p.sG(a.i(6)+1)
o.sG(p.E())
break
case 1:p.sG(a.i(5)+1)
o.sG(a.i(5)+1)
s=p.E()
r=o.E()
if(s==null?r==null:s===r)throw A.b(B.vm)
break
case 2:p.sG(a.i(6)+1)
o.sG(a.i(6)+1)
s=p.E()
r=o.E()
if(s==null?r!=null:s!==r){s=p.E()
if(typeof s!=="number")return s.aa()
if(s<=32){s=o.E()
if(typeof s!=="number")return s.aa()
s=s<=32}else s=!1}else s=!0
if(s)throw A.b(B.vq)
break
case 3:if(a.i(1)===0){p.sG(a.i(8)+1)
o.sG(p.E())
s=p.E()
if(typeof s!=="number")return s.aa()
if(s<=64)throw A.b(B.tS)}else{p.sG(a.i(8)+1)
o.sG(a.i(8)+1)
s=p.E()
r=o.E()
if(s==null?r!=null:s!==r){s=p.E()
if(typeof s!=="number")return s.aa()
if(s<=64){s=o.E()
if(typeof s!=="number")return s.aa()
s=s<=64}else s=!1}else s=!0
if(s)throw A.b(B.vb)}break
default:throw A.b(B.tL)}A.jL(p.E(),o.E(),!0)
return new A.iT(p.E(),o.E())},
o8(a,b,c){var s
A:{if(B.L===a||B.M===a||B.N===a||B.a_===a||B.a0===a){s=!0
break A}if(B.Z===a){s=A.K(b)
break A}s=!1
break A}if(s&&c!==B.d)throw A.b(A.ar(a.b+" requires horizontal top-level scan"))
if(b===B.h&&c!==B.d)throw A.b(B.aS)},
kF(a){var s
A:{s=B.v===a||B.y===a||B.p===a
break A}return s},
o7(a,b,c){var s
if(!c)return
A:{if(B.Y===a||B.L===a){s=A.kF(b)
break A}if(B.ah===a||B.Z===a||B.M===a||B.N===a||B.a_===a||B.a0===a){s=!0
break A}s=null}if(!s)throw A.b(B.tV)},
l6(a){if(a>=4)throw A.b(A.ar("Unknown MCOimg v3 scan "+a))
if(!(a<4))return A.d(B.F,a)
return B.F[a]},
aF(a){var s
A:{if(B.C===a){s=B.bD
break A}if(B.o===a){s=B.m6
break A}if(B.u===a||B.x===a){s=B.m7
break A}if(B.v===a||B.y===a){s=B.m8
break A}if(B.p===a){s=B.ma
break A}if(B.w===a){s=B.mc
break A}if(B.t===a){s=B.mb
break A}s=B.bE
break A}return s},
K(a){var s
A:{s=B.C===a||B.o===a||B.p===a
break A}return s},
aG(a){var s
switch(a.a){case 5:s=0
break
case 3:s=1
break
case 7:s=2
break
case 2:s=3
break
case 1:s=4
break
case 0:s=5
break
case 8:s=6
break
case 6:s=7
break
case 4:s=8
break
default:s=null}return s},
nC(a){var s
A:{s=B.A===a||B.B===a||B.D===a||B.t===a
break A}return s},
jC(a,b,c){var s,r
A:{if(B.o===b||B.u===b||B.x===b||B.z===b||B.h===b||B.A===b||B.B===b||B.D===b||B.t===b||B.w===b){s=A.dg(a,A.q(a).c).a
break A}if(B.v===b||B.y===b){s=A.q(a)
r=s.j("a3<1>")
r=A.kw(new A.a3(a,s.j("x(1)").a(new A.fU(c)),r),r.j("m.E")).a
s=r
break A}if(B.p===b){s=2
break A}s=null
break A}return s},
kE(a,b,c){var s=A.jC(a,b,c)
return s==null||s<=0?null:A.a6(s)},
nn(a,a0){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e=A.c([],t.r),d=A.c([],t.t),c=A.t(t.S,t.L),b=new A.fr(d,e)
for(s=J.v(a),r=0;r<s.gm(a);){q=0
p=0
if(r+3<=s.gm(a)){o=c.l(0,A.jE(a,r,a0))
if(o!=null)for(n=J.v(o),m=n.gm(o)-1;m>=0;--m){l=n.l(o,m)
k=r-l
j=3
for(;;){i=r+j
if(!(i<s.gm(a)&&s.l(a,l+j)===s.l(a,i)))break;++j}if(j<=q)if(j===q)i=p===0||k<p
else i=!1
else i=!0
if(i){p=k
q=j}}}h=s.gm(a)-r
n=q>=3
g=n?1+A.a1(p-1,r-1)+A.a1(q-3,h-3):0
f=n?1+A.a1(q-1,h-1)+q*a0:0
if(n&&g<f){b.$0()
B.a.k(e,new A.bX(B.n,p,q))
for(m=0;m<q;++m)A.jw(c,a,r+m,a0)
r+=q}else{B.a.k(d,s.l(a,r))
A.jw(c,a,r,a0);++r}}b.$0()
return e},
nI(a,b){return""+b+":"+A.bv(J.c3(a,new A.h_(),t.S),0,null)},
nJ(a,b){var s,r,q,p,o,n,m,l,k,j=a.length,i=b.length
if(j!==i)return!1
for(s=0;s<j;++s){r=a[s]
if(!(s<i))return A.d(b,s)
q=b[s]
if(r.b!==q.b||r.c!==q.c||r.a.length!==q.a.length)return!1
for(p=r.a,o=p.length,n=q.a,m=n.length,l=0;l<o;++l){k=p[l]
if(!(l<m))return A.d(n,l)
if(k!==n[l])return!1}}return!0},
ld(a,b,c,d){var s,r,q,p,o,n,m,l,k
for(s=b.length,r=0,q=0;q<b.length;b.length===s||(0,A.l)(b),++q){p=b[q]
o=d-r
n=p.b
if(n>0){m=!0
if(r>0)if(n<=r){m=p.c
m=m<3||m>o}if(m)throw A.b(B.cj)
a.h(1,1)
a.S(n-1,r-1)
n=p.c
a.S(n-3,o-3)
r+=n}else{n=p.a
l=n.length
if(l<=0||l>o)throw A.b(B.cb)
a.h(0,1)
a.S(l-1,o-1)
for(m=n.length,k=0;k<n.length;n.length===m||(0,A.l)(n),++k)a.h(n[k],c)
r+=l}}if(r!==d)throw A.b(B.cf)},
kS(a,b,c){var s,r,q,p,o,n,m,l,k
for(s=a.length,r=0,q=0,p=0;p<a.length;a.length===s||(0,A.l)(a),++p){o=a[p]
n=c-q
m=o.b
if(m>0){l=!0
if(q>0)if(m<=q){l=o.c
l=l<3||l>n}if(l)throw A.b(B.cj)
l=o.c
r+=1+A.a1(m-1,q-1)+A.a1(l-3,n-3)
q+=l}else{k=o.a.length
if(k<=0||k>n)throw A.b(B.cb)
r+=1+A.a1(k-1,n-1)+k*b
q+=k}}if(q!==c)throw A.b(B.cf)
return r},
np(a9,b0){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7=null,a8=J.v(a9)
if(a8.gK(a9))return B.rc
s=A.no(a9,b0)
r=a8.gm(a9)
q=A.N(r,a7,!1,t.gZ)
p=r+1
o=A.lO(p)
n=A.lO(p)
o.aZ(r,0)
n.aZ(r,r*b0)
for(m=r-1,p=s.length;m>=0;--m){l=r-m
for(k=A.jD(1,l,l),j=k.$ti,k=new A.bB(k.a(),j.j("bB<1>")),i=m*b0,j=j.c,h=a7,g=0;k.p();){f=k.b
if(f==null)f=j.a(f)
e=n.cw(m+f.a,m+f.b+1)
if(e==null)continue
d=1+f.c+e.a-i
if(d>=g)if(d===g){f=e.b
c=h==null?a7:h.a
f=f>(c==null?-1:c)}else f=!1
else f=!0
if(f){h=new A.e3(e.b,0)
g=d}}if(!(m<p))return A.d(s,m)
k=s[m]
j=k.length
b=0
for(;b<k.length;k.length===j||(0,A.l)(k),++b){a=k[b]
for(f=A.jD(3,a.b,l),c=f.$ti,f=new A.bB(f.a(),c.j("bB<1>")),a0=1+a.c,c=c.c,a1=a.a;f.p();){a2=f.b
if(a2==null)a2=c.a(a2)
e=o.cw(m+a2.a,m+a2.b+1)
if(e==null)continue
d=a0+a2.c+e.a
if(d>=g)if(d===g){a2=e.b
a3=h==null?a7:h.a
a2=a2>(a3==null?-1:a3)}else a2=!1
else a2=!0
if(a2){h=new A.e3(e.b,a1)
g=d}}}if(h==null)return a7
B.a.n(q,m,h)
o.aZ(m,g)
n.aZ(m,g+i)}a4=A.c([],t.r)
for(m=0;m<r;m=a6){if(!(m>=0))return A.d(q,m)
a5=q[m]
if(a5!=null){p=a5.a
p=p<=m||p>r}else p=!0
if(p)return a7
a6=a5.a
p=a5.b
if(p===0)B.a.k(a4,new A.bX(a8.aF(a9,m,a6),0,0))
else B.a.k(a4,new A.bX(B.n,p,a6-m))}return a4},
no(a0,a1){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c=J.v(a0),b=c.gm(a0),a=J.jn(b,t.cK)
for(s=t.gu,r=0;r<b;++r)a[r]=A.c([],s)
s=t.S
q=A.t(s,t.L)
for(p=t.di,o=0;o<c.gm(a0);++o){if(o+3<=c.gm(a0)){n=q.l(0,A.jE(a0,o,a1))
if(n!=null){m=A.t(s,p)
l=c.gm(a0)-o
for(k=J.v(n),j=k.gm(n)-1,i=o-1;j>=0;--j){h=o-k.l(n,j)
g=A.a1(h-1,i)
f=m.l(0,g)
e=f==null
if((e?null:f.b)===l)continue
d=A.nH(a0,o,h)
if(d<3)continue
if(e||d>f.b)m.n(0,g,new A.cS(h,d,g))}if(!(o<b))return A.d(a,o)
B.a.C(a[o],new A.b4(m,m.$ti.j("b4<2>")))}}A.jw(q,a0,o,a1)}return a},
nH(a,b,c){var s,r=J.v(a),q=0
for(;;){s=b+q
if(!(s<r.gm(a)&&r.l(a,s)===r.l(a,s-c)))break;++q}return q},
jD(a,b,c){return new A.bU(A.nG(a,b,c),t.fB)},
nG(a,b,c){return function(){var s=a,r=b,q=c
var p=0,o=2,n=[],m,l,k,j,i
return function $async$jD(d,e,f){if(e===1){n.push(f)
p=o}for(;;)switch(p){case 0:if(r<s||r>q){p=1
break}m=q-s
p=m<=7?3:4
break
case 3:p=5
return d.b=new A.e2(s,r,B.b.gv(m)),1
case 5:p=1
break
case 4:l=0
case 6:if(!(l<5)){p=8
break}k=B.r4[l]
j=k.b
i=j+s
if(i>r){p=8
break}p=9
return d.b=new A.e2(i,Math.min(k.a+s,r),A.dk(j)),1
case 9:case 7:++l
p=6
break
case 8:case 1:return 0
case 2:return d.c=n.at(-1),3}}}},
jE(a,b,c){var s=J.v(a)
return(B.b.P(s.l(a,b),c*2)|B.b.P(s.l(a,b+1),c)|s.l(a,b+2))>>>0},
jw(a,b,c,d){var s,r
if(c+3>J.J(b))return
s=a.a7(A.jE(b,c,d),new A.fm())
r=J.bf(s)
r.k(s,c)
if(r.gm(s)>48)r.aW(s,0)},
a1(a,b){if(b<0||a<0||a>b)throw A.b(B.co)
if(b<=7)return B.b.gv(b)
return A.dk(a)},
dk(a){if(a<0)throw A.b(B.ce)
if(a<=3)return 3
if(a<=19)return 6
if(a<=275)return 11
return 3+A.nk(a)},
nk(a){var s,r
if(a<0)throw A.b(B.cc)
s=a
r=0
do{s=B.b.I(s,7)
r+=8}while(s!==0)
return r},
bs(a,b,c,d,e,f,g,h){var s,r,q,p,o,n,m,l=J.v(b),k=l.l(b,e*c+d),j=!0,i=0
for(;;){if(!(i<g&&j))break
s=(e+i)*c+d
for(r=0;r<f;++r)if(l.l(b,s+r)!==k){j=!1
break}++i}if(j){a.h(1,1)
a.h(k,h)
return}a.h(0,1)
if(f===1){q=B.b.t(g,2)
A.bs(a,b,c,d,e,f,q,h)
A.bs(a,b,c,d,e+q,f,g-q,h)
return}if(g===1){p=B.b.t(f,2)
A.bs(a,b,c,d,e,p,g,h)
A.bs(a,b,c,d+p,e,f-p,g,h)
return}p=B.b.t(f,2)
q=B.b.t(g,2)
A.bs(a,b,c,d,e,p,q,h)
l=d+p
o=f-p
A.bs(a,b,c,l,e,o,q,h)
n=e+q
m=g-q
A.bs(a,b,c,d,n,p,m,h)
A.bs(a,b,c,l,n,o,m,h)},
br(a,b,c,d,e,f,g,h,i){var s,r,q,p,o,n,m,l,k,j
if(a.i(1)!==0){s=a.i(i)
if(s>=h.length)throw A.b(B.uB)
for(r=0;r<g;++r){q=(e+r)*c+d
for(p=0;p<f;++p){if(!(s<h.length))return A.d(h,s)
B.a.n(b,q+p,h[s])}}return}o=f===1
if(o&&g===1)throw A.b(B.tO)
if(o){n=B.b.t(g,2)
A.br(a,b,c,d,e,f,n,h,i)
A.br(a,b,c,d,e+n,f,g-n,h,i)
return}if(g===1){m=B.b.t(f,2)
A.br(a,b,c,d,e,m,g,h,i)
A.br(a,b,c,d+m,e,f-m,g,h,i)
return}m=B.b.t(f,2)
n=B.b.t(g,2)
A.br(a,b,c,d,e,m,n,h,i)
o=d+m
l=f-m
A.br(a,b,c,o,e,l,n,h,i)
k=e+n
j=g-n
A.br(a,b,c,d,k,m,j,h,i)
A.br(a,b,c,o,k,l,j,h,i)},
jB(a){var s,r,q,p,o=t.S,n=A.t(o,o)
for(o=a.length,s=0;s<a.length;a.length===o||(0,A.l)(a),++s){r=a[s]
q=n.l(0,r)
n.n(0,r,(q==null?0:q)+1)}o=n.$ti.j("Y<1>")
p=A.n(new A.Y(n,o),o.j("m.E"))
B.a.J(p,new A.fX(n))
if(p.length===0)throw A.b(B.ch)
return p},
nw(a){var s,r,q,p=A.a4(t.S),o=A.c([],t.t)
for(s=a.length,r=0;r<a.length;a.length===s||(0,A.l)(a),++r){q=a[r]
if(p.k(0,q))B.a.k(o,q)}return o},
kV(a,b){var s=A.dg(a,A.q(a).c),r=A.n(s,A.w(s).c)
B.a.J(r,new A.h4(b))
return r},
kU(a,b){var s
if(!A.O(a))return b
s=A.cE(a,b)
return s==null?b:s},
l8(a3,a4){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1=A.dg(a3,A.q(a3).c),a2=A.n(a1,A.w(a1).c)
a1=a2.length
if(a1<2||a1>64)return null
a1=t.S
s=A.t(a1,a1)
r=A.t(a1,t.W)
for(a1=a3.length,q=0;q<a3.length;a3.length===a1||(0,A.l)(a3),++q){p=a3[q]
o=s.l(0,p)
s.n(0,p,(o==null?0:o)+1)}for(n=1;n<a3.length;++n){m=a3[n-1]
l=a3[n]
if(m===l)continue
r.a7(m,new A.hi())
r.a7(l,new A.hj())
a1=r.l(0,m)
a1.toString
o=r.l(0,m).l(0,l)
a1.n(0,l,(o==null?0:o)+1)
a1=r.l(0,l)
a1.toString
o=r.l(0,l).l(0,m)
a1.n(0,m,(o==null?0:o)+1)}B.a.J(a2,new A.hk(s))
k=A.dg(a2,A.q(a2).c)
j=a4!=null&&k.V(0,a4)?a4:B.a.gA(a2)
i=A.c([j],t.t)
k.ap(0,j)
for(a1=A.w(k),o=a1.c,a1=a1.c;k.a!==0;){h=B.a.gM(i)
g=k.e
if(g==null)A.k(A.jW("No elements"))
f=a1.a(g.a)
e=r.l(0,h)
d=e==null?null:e.l(0,f)
if(d==null)d=0
for(e=A.p1(k,1,o),c=e.a,c=c.gD(c),e=new A.cg(c,e.b,A.w(e).j("cg<1>"));e.p();){b=c.gu()
a=r.l(0,h)
a0=a==null?null:a.l(0,b)
if(a0==null)a0=0
if(A.ny(b,a0,f,d,s)){d=a0
f=b}}B.a.k(i,f)
k.ap(0,f)}return i},
ny(a,b,c,d,e){var s,r
if(b!==d)return b>d
s=e.l(0,a)
if(s==null)s=0
r=e.l(0,c)
if(r==null)r=0
if(s!==r)return s>r
return a<c},
l4(a,b,c){var s,r,q,p,o,n,m={},l=A.dg(a,A.q(a).c),k=A.n(l,A.w(l).c)
if(k.length<3)return null
l=t.S
s=A.t(l,l)
for(l=a.length,r=0;r<a.length;a.length===l||(0,A.l)(a),++r){q=a[r]
p=s.l(0,q)
s.n(0,q,(p==null?0:p)+1)}o=A.dg(k,A.q(k).c)
m.a=c!=null&&o.V(0,c)?c:B.a.aD(k,new A.ha(s))
n=A.c([],t.t)
while(o.a!==0){B.a.k(n,m.a)
o.ap(0,m.a)
if(o.a===0)break
m.a=o.aD(0,new A.hb(m,b,s))}return n},
kT(a,b,c){var s=A.O(a)?B.U:A.di(a),r=J.v(s),q=r.l(s,b).a,p=r.l(s,c).a,o=(q>>>16&255)-(p>>>16&255),n=(q>>>8&255)-(p>>>8&255),m=(q&255)-(p&255)
return o*o+n*n+m*m},
nl(a,b,c){var s,r,q,p,o,n,m,l,k,j,i=A.jB(a)
if(i.length<2)return B.rb
s=c!=null
if(s&&B.a.V(i,c)){r=A.c([c],t.t)
q=A.q(i)
B.a.C(r,new A.a3(i,q.j("x(1)").a(new A.fq(c)),q.j("a3<1>")))
p=r}else p=null
r=t.q
q=A.c([i],r)
if(p!=null)q.push(p)
q.push(A.kV(a,b))
if(s){s=A.l4(a,b,c)
q.push(s==null?i:s)}s=A.l8(a,c)
q.push(s==null?i:s)
o=A.c([],r)
s=t.N
n=A.a4(s)
m=A.a4(s)
for(s=q.length,l=0;l<q.length;q.length===s||(0,A.l)(q),++l){k=q[l]
if(!n.k(0,B.a.ad(k,",")))continue
j=A.nM(a,k)
if(m.k(0,B.a.ad(j,",")))B.a.k(o,j)}return o},
nM(a,b){var s,r,q,p,o,n,m,l,k,j,i,h,g=t.S,f=A.n(b,g),e=A.kz(a,f),d=J.J(b)<=8,c=d?2:1
for(s=0;s<c;++s,e=r,f=q){for(r=e,q=f,p=!1,o=0;n=f.length,o<n-1;o=m){n=d?n:o+2
for(m=o+1,l=m;l<n;++l){k=A.n(f,g)
j=k.length
if(!(o<j))return A.d(k,o)
i=k[o]
if(!(l<j))return A.d(k,l)
k[o]=k[l]
k[l]=i
h=A.kz(a,k)
if(h<r){r=h
q=k
p=!0}}}if(!p)break}return f},
kz(a,b){var s,r,q,p=A.q(a),o=p.j("r<1,e>")
p=A.n(new A.r(a,p.j("e(1)").a(new A.fl(A.eu(b))),o),o.j("p.E"))
p.$flags=1
s=p
for(r=0,q=0;q<A.a6(b.length);++q)r+=A.kG(s,q).b
return r},
o9(a,b,c){A.hm(a,t.L.a(b),c)},
eu(a){var s,r,q=t.S
q=A.t(q,q)
for(s=J.v(a),r=0;r<s.gm(a);++r)q.n(0,s.l(a,r),r)
return q},
nq(a){var s,r,q,p,o=J.v(a)
if(o.gK(a))return B.rd
s=A.c([],t.g6)
r=o.gA(a)
for(q=1,p=1;p<o.gm(a);++p)if(o.l(a,p)===r)++q
else{B.a.k(s,new A.bZ(r,q))
r=o.l(a,p)
q=1}B.a.k(s,new A.bZ(r,q))
return s},
nr(a,b){var s,r,q,p,o,n=A.c([],t.dc)
for(s=0;r=a.length,s<r;s=o){for(;;){if(s<r){if(!(s>=0))return A.d(a,s)
q=a[s]===b}else q=!1
if(!q)break;++s}if(s>=r)break
if(!(s>=0))return A.d(a,s)
p=a[s]
o=s
for(;;){if(!(o<r&&a[o]===p))break;++o}B.a.k(n,new A.cp(s,p,o-s))}return n},
jz(a,b){var s,r,q,p,o,n,m=J.v(a)
if(m.gK(a))return B.n
s=A.c([],t.t)
r=m.gA(a)
if(typeof r!=="number")return r.ai()
q=B.f.I(r,b)&1
for(p=1,o=1;o<m.gm(a);++o){n=B.b.I(m.l(a,o),b)&1
if(n===q)++p
else{B.a.k(s,p)
q=n
p=1}}B.a.k(s,p)
return s},
jH(a,b){var s,r,q,p,o
for(s=a.length,r=0,q=0,p=0;p<a.length;a.length===s||(0,A.l)(a),++p){o=a[p]
if(o<=0||q+o>b)throw A.b(B.ca)
r+=A.a1(o-1,b-q-1)
q+=o}if(q!==b)throw A.b(B.cl)
return r},
jO(a,b,c){var s,r,q,p
for(s=b.length,r=0,q=0;q<b.length;b.length===s||(0,A.l)(b),++q){p=b[q]
if(p<=0||r+p>c)throw A.b(B.ca)
a.S(p-1,c-r-1)
r+=p}if(r!==c)throw A.b(B.cl)},
hm(a,b,c){var s,r,q,p,o,n,m,l
for(s=J.v(b),r=0;r<c;++r){q=A.kG(b,r)
switch(q.a.a){case 0:a.h(0,1)
for(p=s.gD(b);p.p();)a.h(B.b.I(p.gu(),r)&1,1)
break
case 1:a.h(1,2)
a.h(q.c,1)
A.jO(a,q.d,s.gm(b))
break
case 2:a.h(3,3)
a.h(q.c,1)
for(p=q.d,o=p.length,n=0,m=0;m<p.length;p.length===o||(0,A.l)(p),++m){l=p[m]
A.ok(a,l,s.gm(b)-n)
n+=l}break
case 3:a.h(7,5)
break
case 4:a.h(15,5)
break
case 5:a.h(23,5)
A.lh(a,q.e,s.gm(b))
break
case 6:a.h(31,5)
A.lh(a,q.e,s.gm(b))
break}}},
fv(a,b,c){var s,r,q,p,o=A.a6(c.length),n=A.N(b,0,!1,t.S)
for(s=0;s<o;++s){if(a.i(1)===0){for(r=0;r<b;++r)B.a.n(n,r,(n[r]|B.b.F(a.i(1),s))>>>0)
continue}if(a.i(1)===0){A.kW(a,n,s,b,!1)
continue}if(a.i(1)===0){A.kW(a,n,s,b,!0)
continue}switch(a.i(2)){case 0:break
case 1:for(r=0;r<b;++r)B.a.n(n,r,(n[r]|B.b.F(1,s))>>>0)
break
case 2:A.l2(a,n,s,b,1)
break
case 3:for(r=0;r<b;++r)B.a.n(n,r,(n[r]|B.b.F(1,s))>>>0)
A.l2(a,n,s,b,0)
break}}q=A.q(n)
p=q.j("r<1,e>")
q=A.n(new A.r(n,q.j("e(1)").a(new A.fw(c)),p),p.j("p.E"))
q.$flags=1
return q},
kG(a,b){var s,r,q,p,o,n,m,l,k,j,i=J.v(a)
if(i.gK(a))throw A.b(B.tj)
s=A.jz(a,b)
r=i.gA(a)
if(typeof r!=="number")return r.ai()
q=B.f.I(r,b)&1
r=t.t
p=A.c([],r)
o=A.c([],r)
for(n=0;n<i.gm(a);++n)B.a.k((B.b.I(i.l(a,n),b)&1)===0?o:p,n)
m=A.c([new A.bj(B.y4,1+i.gm(a),q,s,B.n),new A.bj(B.y5,3+A.jH(s,i.gm(a)),q,s,B.n),new A.bj(B.y6,4+A.o4(s,i.gm(a)),q,s,B.n)],t.dG)
r=p.length===0
if(r||o.length===0)B.a.k(m,new A.bj(r?B.y7:B.y8,5,q,s,B.n))
else{B.a.k(m,new A.bj(B.y9,5+A.l7(p,i.gm(a)),q,s,p))
B.a.k(m,new A.bj(B.ya,5+A.l7(o,i.gm(a)),q,s,o))}l=B.a.gA(m)
for(i=A.X(m,1,null,t.ay),r=i.$ti,i=new A.P(i,i.gm(0),r.j("P<p.E>")),r=r.j("p.E");i.p();){k=i.d
j=k==null?r.a(k):k
if(j.b<l.b)l=j}return l},
kW(a,b,c,d,e){var s,r,q,p,o,n=a.i(1)
for(s=b.length,r=0;r<d;){q=d-r
p=e?A.o0(a,q):a.N(q-1)+1
if(p<=0||r+p>d)throw A.b(B.ut)
if(n!==0)for(o=0;o<p;++o){q=r+o
if(!(q>=0&&q<s))return A.d(b,q)
B.a.n(b,q,(b[q]|B.b.F(1,c))>>>0)}r+=p
n=(n^1)>>>0}},
l2(a,b,c,d,e){var s,r,q,p,o,n=a.N(d-1)+1
if(n>d)throw A.b(B.uw)
for(s=b.length,r=e===0,q=-1,p=0;p<n;++p,q=o){o=q+a.N(d-q-(n-p-1)-2)+1
if(o<=q||o>=d)throw A.b(B.tP)
if(r){if(!(o>=0&&o<s))return A.d(b,o)
B.a.n(b,o,(b[o]&~B.b.F(1,c))>>>0)}else{if(!(o>=0&&o<s))return A.d(b,o)
B.a.n(b,o,(b[o]|B.b.F(1,c))>>>0)}}},
l7(a,b){var s,r,q,p,o=A.a1(a.length-1,b-1)
for(s=-1,r=0;q=a.length,r<q;++r,s=p){p=a[r]
o+=A.a1(p-s-1,b-s-(q-r-1)-2)}return o},
lh(a,b,c){var s,r,q,p
a.S(b.length-1,c-1)
for(s=-1,r=0;q=b.length,r<q;++r,s=p){p=b[r]
a.S(p-s-1,c-s-(q-r-1)-2)}},
ok(a,b,c){if(b<=0||c<=0||b>c)throw A.b(B.cp)
if(b<=3){a.h(B.b.P(1,b-1)-1,b)
return}a.h(7,3)
a.S(b-4,c-4)},
o0(a,b){if(b<=0)throw A.b(B.uc)
if(a.i(1)===0)return 1
if(b<2)throw A.b(B.aV)
if(a.i(1)===0)return 2
if(b<3)throw A.b(B.aV)
if(a.i(1)===0)return 3
if(b<4)throw A.b(B.aV)
return a.N(b-4)+4},
o4(a,b){var s,r,q,p,o
for(s=a.length,r=0,q=0,p=0;p<a.length;a.length===s||(0,A.l)(a),++p){o=a[p]
r+=A.o3(o,b-q)
q+=o}if(q!==b)throw A.b(B.tB)
return r},
o3(a,b){if(a<=0||b<=0||a>b)throw A.b(B.cp)
if(a<=3)return a
return 3+A.a1(a-4,b-4)},
lf(a,b,c,d){var s,r,q,p,o,n,m
if(c<=0||B.b.a0(J.J(b),c)!==0)throw A.b(B.ts)
if(J.mP(b))return
s=A.hc(b,c,d,!1,!1)
r=A.hc(b,c,d,!1,!0)
q=A.hc(b,c,d,!0,!1)
p=A.hc(b,c,d,!0,!0)
o=Math.min(s,r)
n=Math.min(q,p)<o
m=n?p<q:r<s
a.h(m?1:0,1)
a.h(n?1:0,1)
A.of(a,b,c,d,n,m)},
hc(a,b,c,d,e){var s,r,q=e?0:b*c,p=B.b.T(J.J(a),b),o=e?0:1
while(o<p){s=A.ft(a,b,o,e)
if(s>=2){r=4+A.a1(s-2,p-o-2)
if(r<s*2){q+=r
o+=s
continue}}q+=A.kC(a,b,c,o,d,e).e;++o}return q},
of(a,b,c,d,e,f){var s,r,q,p,o,n
if(!f){for(s=J.v(b),r=0;r<c;++r)a.h(s.l(b,r),d)
f=!1}q=B.b.T(J.J(b),c)
p=f?0:1
while(p<q){o=A.ft(b,c,p,f)
if(o>=2){s=o-2
n=q-p-2
if(4+A.a1(s,n)<o*2){a.h(3,2)
a.h(3,2)
a.S(s,n)
p+=o
continue}}A.og(a,b,c,d,p,A.kC(b,c,d,p,e,f),e);++p}},
kC(a,a0,a1,a2,a3,a4){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c=new A.bY(0,-1,0,B.aP,2+a0*a1),b=a3?A.l5(a2,a4):B.bF
for(s=b.length,r=a0-1,q=0;q<s;++q){p=b[q]
o=A.kK(a,a0,a2,p,a4)
if(o.length===0&&p===0){n=new A.bY(1,-1,p,o,2)
if(2<c.e)c=n
continue}if(a3)m=p===0?1:2
else m=0
l=B.b.gv(r)
k=B.b.gv(a0)
j=o.length
i=2+m+k+j*(l+a1)
if(i<c.e)c=new A.bY(2,-1,p,o,i)
if(j===0)continue
k=4+m
h=k+a0
g=h+j*a1
if(g<c.e)c=new A.bY(3,0,p,o,g)
f=A.hd(o)
e=k+(B.b.gv(r)+f.length*l*2)+o.length*a1
if(e<c.e)c=new A.bY(3,1,p,o,e)
if(A.jI(o)!=null){d=h+a1
if(d<c.e)c=new A.bY(3,2,p,o,d)}}return c},
og(a,b,c,d,e,f,g){var s,r,q,p,o,n,m=f.a
a.h(m,2)
if(m===1)return
if(m===0){s=e*c
for(m=J.v(b),r=0;r<c;++r)a.h(m.l(b,s+r),d)
return}if(m===2){if(g)A.jN(a,f.c)
q=B.b.gv(c-1)
m=f.d
a.h(m.length,B.b.gv(c))
for(p=m.length,o=0;o<m.length;m.length===p||(0,A.l)(m),++o){n=m[o]
a.h(n.a,q)
a.h(n.b,d)}return}if(m!==3||f.b===3)throw A.b(B.tn)
m=f.b
a.h(m,2)
if(g)A.jN(a,f.c)
switch(m){case 0:A.oh(a,f.d,c,d)
break
case 1:A.oj(a,f.d,c,d)
break
case 2:A.oi(a,f.d,c,d)
break
default:throw A.b(B.rD)}},
oh(a,b,c,d){var s,r,q,p,o
for(s=0,r=0;r<c;++r){q=s<b.length&&b[s].a===r
a.h(q?1:0,1)
if(q)++s}for(p=b.length,o=0;o<b.length;b.length===p||(0,A.l)(b),++o)a.h(b[o].b,d)},
oi(a,b,c,d){var s,r,q,p=A.jI(b)
if(p==null)throw A.b(B.rF)
for(s=0,r=0;r<c;++r){q=s<b.length&&b[s].a===r
a.h(q?1:0,1)
if(q)++s}a.h(p,d)},
oj(a,b,c,d){var s,r,q,p,o,n=A.hd(b),m=c-1,l=B.b.gv(m)
a.h(n.length-1,B.b.gv(m))
for(m=n.length,s=0;s<n.length;n.length===m||(0,A.l)(n),++s){r=n[s]
a.h(r.a,l)
q=r.b
a.h(q.length-1,l)
for(p=q.length,o=0;o<q.length;q.length===p||(0,A.l)(q),++o)a.h(q[o],d)}},
kZ(a,a0,a1,a2,a3){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b
if(a1<=0||B.b.a0(a0,a1)!==0)throw A.b(B.vG)
if(a0===0)return B.n
s=a.i(1)===0
r=!s
q=a.i(1)!==0
p=A.N(a0,0,!1,t.S)
if(s){for(o=0;o<a1;++o){n=a.i(a2)
if(n>a3)A.k(B.K)
B.a.n(p,o,n)}r=!1}m=B.b.T(a0,a1)
l=r?0:1
for(s=a1-1;l<m;){k=l*a1
j=a.i(2)
if(j===0){for(o=0;o<a1;++o){n=a.i(a2)
if(n>a3)A.k(B.K)
B.a.n(p,k+o,n)}++l
continue}if(j===1){A.dl(p,k,a1,l,0,r);++l
continue}if(j===2){A.dl(p,k,a1,l,A.l0(a,l,q,r),r)
i=a.i(B.b.gv(a1))
if(i>a1)throw A.b(B.vh)
h=B.b.gv(s)
for(g=-1,f=0;f<i;++f,g=o){o=a.i(h)
if(o>=a1||o<=g)throw A.b(B.uI)
n=a.i(a2)
if(n>a3)A.k(B.K)
B.a.n(p,k+o,n)}++l
continue}if(j!==3)throw A.b(B.ud)
e=a.i(2)
if(e===3){if(l+2>m)throw A.b(B.vj)
d=a.N(m-l-2)+2
for(c=0;c<d;++c){b=l+c
A.dl(p,b*a1,a1,b,0,r)}l+=d
continue}A.dl(p,k,a1,l,A.l0(a,l,q,r),r)
switch(e){case 0:A.l_(a,p,k,a1,a2,a3,!1)
break
case 1:A.nZ(a,p,k,a1,a2,a3)
break
case 2:A.l_(a,p,k,a1,a2,a3,!0)
break
default:throw A.b(B.vI)}++l}return p},
l0(a,b,c,d){var s
if(!c)return 0
s=A.kX(a)
if(b===0&&d&&s!==0)throw A.b(B.u0)
return s},
o_(a,b,c){var s=a.i(b)
if(s>c)throw A.b(B.K)
return s},
l_(a,b,c,d,e,f,g){var s,r,q,p,o=A.c([],t.t)
for(s=0;s<d;++s)if(a.i(1)!==0)B.a.k(o,s)
r=o.length
if(r===0)throw A.b(B.uh)
if(g){q=A.o_(a,e,f)
for(r=o.length,p=0;p<o.length;o.length===r||(0,A.l)(o),++p)B.a.n(b,c+o[p],q)
return}for(p=0;p<o.length;o.length===r||(0,A.l)(o),++p){s=o[p]
q=a.i(e)
if(q>f)A.k(B.K)
B.a.n(b,c+s,q)}},
nZ(a,b,c,d,e,f){var s,r,q,p,o,n,m=d-1,l=B.b.gv(m),k=a.i(B.b.gv(m))+1
for(s=-1,r=0;r<k;++r){q=a.i(l)
p=a.i(l)+1
if(q<=s||q+p>d)throw A.b(B.vS)
for(m=q+p,o=q;o<m;++o){n=a.i(e)
if(n>f)A.k(B.K)
B.a.n(b,c+o,n)}s=m-1}},
hz(a,b,c,d,e){var s,r,q,p,o,n,m
if(c<=0||B.b.a0(J.J(b),c)!==0)throw A.b(B.tF)
s=A.kJ(b,c,d,e,!1)
r=A.kJ(b,c,d,e,!0)<s
a.h(r?1:0,1)
if(!r){for(q=J.v(b),p=0;p<c;++p)a.h(q.l(b,p),d)
r=!1}o=B.b.T(J.J(b),c)
n=r?0:1
while(n<o){m=A.ft(b,c,n,r)
if(m>=2){a.h(6,3)
a.S(m-2,o-n-2)
n+=m
continue}A.oa(a,b,c,d,n,A.kB(b,c,d,n,e,r),e,r);++n}},
h5(b1,b2,b3,b4,b5,b6){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0
if(b3<=0||B.b.a0(b2,b3)!==0)throw A.b(B.ux)
s=b1.i(1)===0
r=!s
q=A.N(b2,0,!1,t.S)
if(s){for(p=0;p<b3;++p){o=b1.i(b4)
if(o>b6)throw A.b(B.vV)
B.a.n(q,p,o)}r=!1}n=B.b.T(b2,b3)
m=r?0:1
for(s=b3-1,l=t.t;m<n;){k=m*b3
j=b1.i(3)
i=j===0
if(i||j===6){h=i?1:b1.N(n-m-2)+2
g=m+h
if(g>n)throw A.b(B.uL)
for(f=0;f<h;++f){e=m+f
A.dl(q,e*b3,b3,e,0,r)}m=g
continue}if(j===1){for(p=0;p<b3;++p){o=b1.i(b4)
if(o>b6)throw A.b(B.vA)
B.a.n(q,k+p,o)}++m
continue}d=A.kX(b1)
if(m===0&&r&&d!==0)throw A.b(B.ue)
A.dl(q,k,b3,m,d,r)
if(j===7){++m
continue}c=b5&&b1.i(1)!==0
if(j===2||j===3){b=b1.N(s)+1
if(b>b3)throw A.b(B.vP)
a=A.nP(b1,b,b3)
if(j===3){i=B.a.gA(a)
if(c){i=A.bG(q,b3,m,i,d,r)
a0=b1.O()+1
o=i+((a0&1)===1?B.b.t(a0+1,2):-B.b.t(a0,2))}else o=b1.i(b4)
if(o<0||o>b6)A.k(B.aT)
for(i=a.length,a1=0;a1<a.length;a.length===i||(0,A.l)(a),++a1)B.a.n(q,k+a[a1],o)}else for(i=a.length,a1=0;a1<a.length;a.length===i||(0,A.l)(a),++a1){p=a[a1]
if(c){a0=A.bG(q,b3,m,p,d,r)
a2=b1.O()+1
o=a0+((a2&1)===1?B.b.t(a2+1,2):-B.b.t(a2,2))}else o=b1.i(b4)
if(o<0||o>b6)A.k(B.aT)
B.a.n(q,k+p,o)}++m
continue}i=j===4
if(i||j===5){a=A.c([],l)
if(i){a3=b1.N(s)+1
if(a3>b3)throw A.b(B.uF)
for(a4=0,a5=0;a5<a3;++a5){a6=a3-a5-1
a7=a4+b1.N(b3-a4-a6-1)
a8=b1.N(b3-a7-a6-1)+1
if(a7<a4||a7+a8>b3)throw A.b(B.uK)
for(a4=a7+a8,p=a7;p<a4;++p)B.a.k(a,p)}}else{a7=b1.N(s)
a9=b1.N(b3-a7-1)+1
if(a7+a9>b3)throw A.b(B.v7)
for(b0=0;b0<a9;++b0)if(b1.i(1)!==0)B.a.k(a,a7+b0)
if(a.length===0)throw A.b(B.vO)}for(i=a.length,a1=0;a1<a.length;a.length===i||(0,A.l)(a),++a1){p=a[a1]
if(c){a0=A.bG(q,b3,m,p,d,r)
a2=b1.O()+1
o=a0+((a2&1)===1?B.b.t(a2+1,2):-B.b.t(a2,2))}else o=b1.i(b4)
if(o<0||o>b6)A.k(B.aT)
B.a.n(q,k+p,o)}++m
continue}throw A.b(B.tJ)}return q},
kJ(a,b,c,d,e){var s,r=e?0:b*c,q=B.b.T(J.J(a),b),p=e?0:1
while(p<q){s=A.ft(a,b,p,e)
if(s>=2){r+=3+A.a1(s-2,q-p-2)
p+=s
continue}r+=A.kB(a,b,c,p,d,e).e;++p}return r},
ft(a,b,c,d){var s,r,q,p,o,n,m,l,k=J.v(a),j=B.b.T(k.gm(a),b)
for(s=c,r=0;s<j;++s){q=s*b
o=q-b
n=s===0
m=0
for(;;){if(!(m<b)){p=!0
break}l=n&&d?0:k.l(a,o+m)
if(k.l(a,q+m)!==l){p=!1
break}++m}if(!p)break;++r}return r},
kK(a,b,c,d,e){var s,r,q,p=A.c([],t.gS),o=c*b
for(s=J.v(a),r=0;r<b;++r){q=s.l(a,o+r)
if(q!==A.bG(a,b,c,r,d,e))B.a.k(p,new A.f1(r,q))}return p},
kB(a5,a6,a7,a8,a9,b0){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4=new A.bW(1,0,B.aP,!1,3+a6*a7)
for(s=A.l5(a8,b0),r=s.length,q=a6-1,p=0;p<r;++p){o=s[p]
n=A.kK(a5,a6,a8,o,b0)
m=n.length
if(m===0){m=o===0
l=m?0:7
if(m)m=0
else m=2
m=3+m
k=new A.bW(l,o,B.aP,!1,m)
if(m<a4.e)a4=k
continue}l=3+(o===0?1:2)
j=l+A.a1(m-1,q)+A.kI(n,a6)+A.jx(a5,a6,a8,n,a7,o,a9,b0).b
if(j<a4.e)a4=new A.bW(2,o,n,A.jx(a5,a6,a8,n,a7,o,a9,b0).a,j)
i=A.ni(a5,a6,a8,n,a7,o,a9,b0)
if(i!=null){h=l+A.a1(n.length-1,q)+A.kI(n,a6)+i.b
if(h<a4.e)a4=new A.bW(3,o,n,i.a,h)}g=A.jx(a5,a6,a8,n,a7,o,a9,b0)
f=A.hd(n)
e=A.a1(f.length-1,q)
for(d=0,c=0;m=f.length,c<m;++c){b=f[c]
a=m-c-1
m=b.a
a0=b.b
e+=A.a1(m-d,a6-d-a-1)+A.a1(a0.length-1,a6-m-a-1)
d=m+a0.length}m=g.b
a1=l+e+m
if(a1<a4.e)a4=new A.bW(4,o,n,g.a,a1)
a2=B.a.gM(n).a-B.a.gA(n).a+1
a3=l+A.a1(B.a.gA(n).a,q)+A.a1(a2-1,a6-B.a.gA(n).a-1)+a2+m
if(a3<a4.e)a4=new A.bW(5,o,n,g.a,a3)}return a4},
oa(a,b,c,a0,a1,a2,a3,a4){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d=a2.a
a.h(d,3)
if(d===0)return
s=a1*c
if(d===1){for(d=J.v(b),r=0;r<c;++r)a.h(d.l(b,s+r),a0)
return}q=a2.b
A.jN(a,q)
if(d===7)return
if(a3)a.h(a2.d?1:0,1)
p=a2.c
switch(d){case 2:a.S(p.length-1,c-1)
A.l9(a,p,c)
A.jM(a,b,c,a0,a1,p,q,a2.d,a4)
break
case 3:a.S(p.length-1,c-1)
A.l9(a,p,c)
if(a2.d)a.R(A.kO(A.ns(b,c,a1,B.a.gA(p),q,a4))-1)
else a.h(B.a.gA(p).b,a0)
break
case 4:o=A.hd(p)
a.S(o.length-1,c-1)
for(n=0,m=0;d=o.length,m<d;++m){l=o[m]
k=d-m-1
d=l.a
a.S(d-n,c-n-k-1)
j=l.b
a.S(j.length-1,c-d-k-1)
n=d+j.length}A.jM(a,b,c,a0,a1,p,q,a2.d,a4)
break
case 5:i=B.a.gA(p).a
h=B.a.gM(p).a-i+1
a.S(i,c-1)
a.S(h-1,c-i-1)
for(g=0,f=0;f<h;++f){e=g<p.length&&p[g].a===i+f
a.h(e?1:0,1)
if(e)++g}A.jM(a,b,c,a0,a1,p,q,a2.d,a4)
break
default:throw A.b(B.rS)}},
jN(a,b){if(b===0){a.h(0,1)
return}a.h(1,1)
a.h(b===1?0:1,1)},
kX(a){if(a.i(1)===0)return 0
return a.i(1)===0?1:2},
dl(a,b,c,d,e,f){var s
for(s=0;s<c;++s)B.a.n(a,b+s,A.bG(a,c,d,s,e,f))},
bG(a,b,c,d,e,f){var s,r
if(c===0&&f)return 0
s=(c-1)*b
switch(e){case 0:r=J.e8(a,s+d)
break
case 1:r=J.e8(a,s+(d===0?b-1:d-1))
break
case 2:r=d+1
r=J.e8(a,s+(r===b?0:r))
break
default:r=J.e8(a,s+d)
break}return r},
kI(a,b){var s,r,q,p,o
for(s=0,r=-1,q=0;p=a.length,q<p;++q,r=o){o=a[q].a
s+=A.a1(o-r-1,b-r-(p-q-1)-2)}return s},
l9(a,b,c){var s,r,q,p
for(s=-1,r=0;q=b.length,r<q;++r,s=p){p=b[r].a
a.S(p-s-1,c-s-(q-r-1)-2)}},
l5(a,b){if(a===0&&b)return B.bF
return B.mj},
jx(a,b,c,d,e,f,g,h){var s,r,q,p,o=d.length,n=o*e
if(!g)return new A.cn(!1,n)
for(s=0,r=0;r<d.length;d.length===o||(0,A.l)(d),++r){q=d[r]
p=q.b-A.bG(a,b,c,q.a,f,h)
if(p===0)A.k(B.aR)
s+=A.dk((p>0?p*2-1:-p*2)-1)}return s<n?new A.cn(!0,1+s):new A.cn(!1,1+n)},
ni(a,b,c,d,e,f,g,h){var s,r,q,p,o,n,m
if(A.jI(d)!=null)s=new A.cn(!1,e+(g?1:0))
else s=null
if(!g)return s
for(r=d.length,q=null,p=0;p<d.length;d.length===r||(0,A.l)(d),++p,q=n){o=d[p]
n=o.b-A.bG(a,b,c,o.a,f,h)
if(q!=null&&q!==n)return s}q.toString
r=1+A.dk(A.kO(q)-1)
m=new A.cn(!0,r)
return s==null||r<s.b?m:s},
ns(a,b,c,d,e,f){return d.b-A.bG(a,b,c,d.a,e,f)},
kO(a){if(a===0)throw A.b(B.aR)
return a>0?a*2-1:-a*2},
jM(a,b,c,d,e,f,g,h,i){var s,r,q,p,o
for(s=f.length,r=0;r<f.length;f.length===s||(0,A.l)(f),++r){q=f[r]
p=q.b
if(h){o=p-A.bG(b,c,e,q.a,g,i)
if(o===0)A.k(B.aR)
a.R((o>0?o*2-1:-o*2)-1)}else a.h(p,d)}},
jI(a){var s,r,q,p
if(a.length===0)return null
s=B.a.gA(a).b
for(r=A.X(a,1,null,A.q(a).c),q=r.$ti,r=new A.P(r,r.gm(0),q.j("P<p.E>")),q=q.j("p.E");r.p();){p=r.d
if((p==null?q.a(p):p).b!==s)return null}return s},
hd(a){var s,r,q,p,o,n,m,l,k
if(a.length===0)return B.ra
s=A.c([],t.do)
r=B.a.gA(a).a
q=A.c([B.a.gA(a).b],t.t)
for(p=A.X(a,1,null,A.q(a).c),o=p.$ti,p=new A.P(p,p.gm(0),o.j("P<p.E>")),n=t.S,o=o.j("p.E");p.p();){m=p.d
if(m==null)m=o.a(m)
l=m.a
if(l===r+q.length)B.a.k(q,m.b)
else{k=A.n(q,n)
B.a.k(s,new A.e5(r,k))
B.a.bv(q)
B.a.k(q,m.b)
r=l}}p=A.n(q,n)
B.a.k(s,new A.e5(r,p))
return s},
nP(a,b,c){var s,r,q,p=A.c([],t.t)
for(s=-1,r=0;r<b;++r,s=q){q=s+1+a.N(c-s-(b-r-1)-2)
if(q>=c)throw A.b(B.uk)
B.a.k(p,q)}return p},
kD(a,b){var s,r,q,p
for(s=a.length,r=null,q=0;q<s;++q){p=a[q]
if(p===b)continue
if(r==null)r=p
if(p!==r)return null}return r},
lg(a,b,c,d){var s,r,q,p,o,n,m
if(c<=0||B.b.a0(J.J(b),c)!==0)throw A.b(B.t_)
for(s=J.v(b),r=0;r<c;++r)a.h(s.l(b,r),d)
q=B.b.T(s.gm(b),c)
for(p=1;p<q;++p){o=p*c
n=o-c
r=0
for(;;){if(!(r<c)){m=!0
break}if(s.l(b,o+r)!==s.l(b,n+r)){m=!1
break}++r}a.h(m?1:0,1)
if(!m)for(r=0;r<c;++r)a.h(s.l(b,o+r),d)}},
l1(a,b,c,d){var s,r,q,p,o,n,m,l
if(c<=0||B.b.a0(b,c)!==0)throw A.b(B.v_)
s=A.N(b,0,!1,t.S)
for(r=0;r<c;++r)B.a.n(s,r,a.i(d))
q=B.b.T(b,c)
for(p=1;p<q;++p){o=p*c
n=o-c
if(a.i(1)!==0)for(r=0;r<c;++r){m=o+r
l=n+r
if(!(l>=0&&l<b))return A.d(s,l)
l=s[l]
if(!(m>=0&&m<b))return A.d(s,m)
s[m]=l}else for(r=0;r<c;++r)B.a.n(s,o+r,a.i(d))}return s},
bH(a,b,c){var s,r,q=J.v(c)
if(q.gK(c)||q.gm(c)>A.L(b))throw A.b(B.X)
s=A.nj(b,c)
if(s==null){A.ob(a,b,c)
return}r=s===4?3:s
if(r<0||r>=4)A.k(B.rV)
if(A.L(b)<=64)a.h(1,1)
else{a.h(1,1)
a.h(1,1)
a.h(1,1)
a.h(1,1)}a.h(r,2)
A.oc(a,b,c,s)},
aH(a,b){var s,r,q,p,o,n,m,l=A.nW(a,b),k=l.a
if(k!=null)return A.nU(a,b,k)
s=l.b
s.toString
r=A.c([],t.t)
q=A.a4(t.S)
for(p=0;p<s;++p){o=a.i(A.A(b))
if(A.O(b)){n=A.bq(b)
m=n.length
if(o>=m)A.k(A.ar("Dynamic palette color id out of range: "+o))
if(!(o<m))return A.d(n,o)
o=n[o]}A.cF(o,b,!0)
if(!q.k(0,o))throw A.b(B.v0)
B.a.k(r,o)}return r},
ob(a,b,c){var s=J.v(c)
A.od(a,b,s.gm(c))
for(s=s.gD(c);s.p();)a.h(A.W(b,s.gu()),A.A(b))},
od(a,b,c){var s=A.L(b)
if(c<=0||c>s)throw A.b(B.X)
if(s<=64){a.h(0,1)
a.h(c-1,A.A(b))
return}if(c<=64){a.h(0,1)
a.h(c-1,6)
return}if(c<=128){a.h(1,1)
a.h(0,1)
a.h(c-65,6)
return}if(c<=384){a.h(1,1)
a.h(1,1)
a.h(0,1)
a.h(c-129,8)
return}a.h(1,1)
a.h(1,1)
a.h(1,1)
a.h(0,1)
a.h(c-385,7)},
nW(a,b){var s,r=null,q=A.L(b)
if(q<=64){if(a.i(1)!==0)return new A.ba(a.i(2),r)
return new A.ba(r,a.i(A.A(b))+1)}if(a.i(1)===0)return new A.ba(r,a.i(6)+1)
if(a.i(1)===0)return new A.ba(r,a.i(6)+65)
if(a.i(1)===0){s=a.i(8)+129
if(s>q)throw A.b(B.aW)
return new A.ba(r,s)}if(a.i(1)===0){s=a.i(7)+385
if(s>q)throw A.b(B.aW)
return new A.ba(r,s)}return new A.ba(a.i(2),r)},
nB(a,b){var s=A.L(a)
if(b<=0||b>s)throw A.b(B.X)
if(s<=64)return 1+A.A(a)
if(b<=64)return 7
if(b<=128)return 8
return 11},
nj(a,b){var s,r,q,p,o,n,m,l,k=J.v(b),j=A.nB(a,k.gm(b))
k=k.gm(b)
s=A.A(a)
r=A.L(a)<=64?3:6
q=t.b9
p=A.c([],q)
o=A.nz(a,b)
if(o)B.a.C(p,A.c([new A.bz(r+A.L(a),0),new A.bz(A.nF(a,b),1),new A.bz(A.nE(a,b),2)],q))
if(a===B.l){if(o)B.a.k(p,new A.bz(A.nA(b),3))
B.a.k(p,new A.bz(A.nD(b),4))}if(p.length===0)return null
n=B.a.gA(p)
for(q=A.X(p,1,null,t.gI),m=q.$ti,q=new A.P(q,q.gm(0),m.j("P<p.E>")),m=m.j("p.E");q.p();){l=q.d
if(l==null)l=m.a(l)
if(l.a<n.a)n=l}return n.a<j+k*s?n.b:null},
nz(a,b){var s,r,q,p,o=A.a4(t.S)
for(s=J.ao(b),r=-1;s.p();r=p){q=s.gu()
A.cF(q,a,!1)
if(!o.k(0,q))throw A.b(B.rJ)
p=A.W(a,q)
if(p<=r)return!1}return!0},
nF(a,b){var s,r,q=A.L(a)<=64?3:6,p=J.v(b),o=q+A.kQ(a,p.gm(b))+A.A(a),n=A.W(a,p.gA(b))
for(q=p.ak(b,1),p=q.$ti,q=new A.P(q,q.gm(0),p.j("P<p.E>")),p=p.j("p.E");q.p();n=r){s=q.d
r=A.W(a,s==null?p.a(s):s)
o+=A.dk(r-n-1)}return o},
nE(a,b){var s,r,q=A.kR(a,b),p=A.L(a)<=64?3:6,o=p+A.a1(q.length-1,A.L(a)-1),n=A.A(a)
for(p=q.length,s=0;s<q.length;q.length===p||(0,A.l)(q),++s){r=q[s]
o+=n+A.dk(r.b-r.a+1-1)}return o},
nA(a){var s=A.jy(J.mO(a,0,new A.fR(),t.S))
return(A.L(B.l)<=64?3:6)+1+8+s*64},
nD(a){var s,r,q,p=t.S,o=J.bf(a),n=o.aC(a,A.kb(),p)
n=A.n(n,n.$ti.j("p.E"))
n.$flags=1
s=A.jy(B.a.an(n,0,new A.fS(),p))
r=s<=1?0:B.b.gv(s-1)
p=A.L(B.l)<=64?3:6
n=A.kQ(B.l,o.gm(a))
q=s===1?3:8
return p+1+n+1+q+o.gm(a)*(6+r)},
lc(a,b,c){var s=A.L(b)
if(c<=0||c>s)throw A.b(B.X)
if(s<=64){a.h(c-1,A.A(b))
return}if(c<=64){a.h(0,1)
a.h(c-1,6)
return}if(c<=128){a.h(1,1)
a.h(0,1)
a.h(c-65,6)
return}a.h(1,1)
a.h(1,1)
a.h(c-129,B.b.gv(s-129))},
kY(a,b){var s,r=A.L(b)
if(r<=64)return a.i(A.A(b))+1
if(a.i(1)===0)return a.i(6)+1
if(a.i(1)===0)return a.i(6)+65
if(r<=128)throw A.b(B.ve)
s=a.i(B.b.gv(r-129))+129
if(s>r)throw A.b(B.aW)
return s},
kQ(a,b){var s=A.L(a)
if(b<=0||b>s)throw A.b(B.X)
if(s<=64)return A.A(a)
if(b<=64)return 7
if(b<=128)return 8
return 2+B.b.gv(s-129)},
oc(a,b,a0,a1){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c
switch(a1){case 0:s=J.c3(a0,new A.hA(b),t.S).cz(0)
for(r=0;r<A.L(b);++r)a.h(s.V(0,r)?1:0,1)
break
case 1:q=J.v(a0)
A.lc(a,b,q.gm(a0))
a.h(A.W(b,q.gA(a0)),A.A(b))
p=A.W(b,q.gA(a0))
for(q=q.ak(a0,1),o=q.$ti,q=new A.P(q,q.gm(0),o.j("P<p.E>")),o=o.j("p.E");q.p();p=r){n=q.d
r=A.W(b,n==null?o.a(n):n)
a.R(r-p-1)}break
case 2:m=A.kR(b,a0)
a.S(m.length-1,A.L(b)-1)
for(q=m.length,l=0;l<m.length;m.length===q||(0,A.l)(m),++l){k=m[l]
o=k.a
a.h(o,A.A(b))
a.R(k.b-o+1-1)}break
case 3:if(b!==B.l)throw A.b(B.t5)
a.h(0,1)
q=t.S
s=J.c3(a0,A.kb(),q).cz(0)
j=s.an(0,0,new A.hB(),q)
a.h(j,8)
for(i=0;i<8;++i){if((j&B.b.F(1,i))>>>0===0)continue
for(q=i<<6,h=0;h<64;++h)a.h(s.V(0,(q|h)>>>0)?1:0,1)}break
case 4:if(b!==B.l)throw A.b(B.rB)
a.h(1,1)
q=J.v(a0)
A.lc(a,b,q.gm(a0))
o=t.S
q=q.aC(a0,A.kb(),o)
q=A.n(q,q.$ti.j("p.E"))
q.$flags=1
g=q
j=B.a.an(g,0,new A.hC(),o)
f=A.c([],t.t)
for(i=0;i<8;++i)if((j&B.b.F(1,i))>>>0!==0)B.a.k(f,i)
e=f.length===1
a.h(e?0:1,1)
if(e){a.h(B.a.gcE(f),3)
for(q=g.length,l=0;l<g.length;g.length===q||(0,A.l)(g),++l)a.h(g[l]&63,6)
break}a.h(j,8)
d=B.b.gv(f.length-1)
q=A.t(o,o)
for(c=0;c<f.length;++c)q.n(0,f[c],c)
for(o=g.length,l=0;l<g.length;g.length===o||(0,A.l)(g),++l){r=g[l]
n=q.l(0,B.b.I(r,6))
n.toString
a.h(n,d)
a.h(r&63,6)}break
default:throw A.b(B.tk)}},
nU(a,b,c){var s,r,q,p,o,n
switch(c){case 0:s=A.nT(a,b)
break
case 1:s=A.nY(a,b)
break
case 2:s=A.nX(a,b)
break
case 3:s=A.nS(a,b)
break
default:s=A.k(B.uO)}r=s.length
if(r===0||r>A.L(b))throw A.b(B.uq)
q=A.c([],t.t)
p=A.a4(t.S)
for(r=s.length,o=0;o<s.length;s.length===r||(0,A.l)(s),++o){n=s[o]
if(n>=A.L(b)||!p.k(0,n))throw A.b(B.um)
B.a.k(q,A.nx(b,n))}return q},
nT(a,b){var s,r=A.c([],t.t)
for(s=0;s<A.L(b);++s)if(a.i(1)!==0)B.a.k(r,s)
return r},
nY(a,b){var s,r=A.kY(a,b)
if(r<=0||r>A.L(b))throw A.b(B.uf)
s=A.c([a.i(A.A(b))],t.t)
while(s.length<r)B.a.k(s,B.a.gM(s)+a.O()+1)
return s},
nX(a,b){var s,r,q,p,o,n,m,l=a.N(A.L(b)-1)+1,k=A.L(b)
if(l>k)throw A.b(B.vW)
s=A.c([],t.t)
for(r=-1,q=0;q<l;++q,r=n){p=a.i(A.A(b))
o=a.O()+1
n=p+o-1
if(p<=r||n>=A.L(b)||s.length+o>A.L(b))throw A.b(B.vB)
for(m=0;m<o;++m)B.a.k(s,p+m)}return s},
nS(a,b){var s
if(b!==B.l)throw A.b(B.tK)
switch(a.i(1)){case 0:s=A.nR(a,b)
break
case 1:s=A.nV(a,b)
break
default:s=A.k(B.vR)}return s},
nR(a,b){var s,r,q,p,o,n
if(b!==B.l)throw A.b(B.u2)
s=a.i(8)
if(s===0)throw A.b(B.ug)
r=A.c([],t.t)
for(q=0;q<8;++q){if((s&B.b.F(1,q))>>>0===0)continue
p=r.length
for(o=q<<6,n=0;n<64;++n)if(a.i(1)!==0)B.a.k(r,(o|n)>>>0)
if(r.length===p)throw A.b(B.uy)}return r},
nV(a,b){var s,r,q,p,o,n,m,l,k,j,i,h,g
if(b!==B.l)throw A.b(B.uM)
s=A.kY(a,b)
if(a.i(1)===0){if(s>64)throw A.b(B.uo)
r=a.i(3)
q=J.jn(s,t.S)
for(p=r<<6,o=0;o<s;++o)q[o]=(p|a.i(6))>>>0
return q}n=a.i(8)
m=A.jy(n)
if(m<=1)throw A.b(B.vy)
if(s>m*64)throw A.b(B.vs)
p=t.t
l=A.c([],p)
for(r=0;r<8;++r)if((n&B.b.F(1,r))>>>0!==0)B.a.k(l,r)
k=B.b.gv(m-1)
j=A.c([],p)
i=A.a4(t.S)
for(h=0;h<s;++h){g=a.i(k)
if(g>=l.length)throw A.b(B.u_)
i.k(0,g)
if(!(g<l.length))return A.d(l,g)
B.a.k(j,(l[g]<<6|a.i(6))>>>0)}if(i.a!==m)throw A.b(B.tX)
return j},
W(a,b){var s
A.cF(b,a,!1)
if(!A.O(a))return b
s=A.cE(a,b)
if(s==null)throw A.b(A.az("Color "+b+" is outside dynamic profile "+a.q(0)))
return s},
nx(a,b){if(!A.O(a))return b
return A.ju(a,b)},
kH(a){var s
A.u(a)
s=A.cE(B.l,a)
if(s==null)throw A.b(A.az("Color "+a+" is outside dynamicGlobal512"))
return s},
kR(a,b){var s,r,q,p,o,n,m,l=J.c3(b,new A.fT(a),t.S)
l=A.n(l,l.$ti.j("p.E"))
l.$flags=1
s=l
r=A.c([],t.dW)
q=B.a.gA(s)
for(l=A.X(s,1,null,A.q(s).c),p=l.$ti,l=new A.P(l,l.gm(0),p.j("P<p.E>")),p=p.j("p.E"),o=q;l.p();o=m){n=l.d
m=n==null?p.a(n):n
if(m===o+1)continue
B.a.k(r,new A.e4(q,o))
q=m}B.a.k(r,new A.e4(q,o))
return r},
jy(a){var s,r
for(s=a,r=0;s!==0;){r+=s&1
s=B.b.I(s,1)}return r},
bF(a,b,c){var s=A.O(a)?A.ju(a,b):b
A.cF(s,a,!0)
return s},
o1(a,b,c,d){var s,r,q
if(d){if(c!==0)throw A.b(B.uR)
return A.ad(b)}s=A.A(b)
r=s<5?s:5
if((c&~(B.b.F(1,r)-1))!==0)A.k(B.ul)
q=s-r
return A.bF(b,q>0?(c|B.b.F(a.i(q),r))>>>0:c,!0)},
A(a){var s=3
switch(a.a){case 0:s=1
break
case 1:s=2
break
case 2:break
case 8:break
case 3:s=4
break
case 6:s=4
break
case 4:s=5
break
case 7:s=5
break
case 5:s=6
break
case 9:break
case 10:s=4
break
case 11:s=5
break
case 12:s=6
break
case 13:s=7
break
case 14:s=8
break
case 15:s=9
break
default:s=null}return s},
L(a){var s=8
switch(a.a){case 0:s=2
break
case 1:s=4
break
case 2:break
case 8:break
case 3:s=16
break
case 6:s=16
break
case 4:s=32
break
case 7:s=32
break
case 5:s=64
break
case 9:break
case 10:s=16
break
case 11:s=32
break
case 12:s=64
break
case 13:s=128
break
case 14:s=256
break
case 15:s=512
break
default:s=null}return s},
kM(a,b){var s=A.q(b),r=s.j("r<1,e>")
s=A.n(new A.r(b,s.j("e(1)").a(new A.fF(a)),r),r.j("p.E"))
s.$flags=1
return s},
kL(a){var s,r,q,p=A.L(a),o=J.cy(p,t.S)
for(s=0;s<p;++s){r=A.bq(a)
q=r.length
if(s>=q)A.k(A.ar("Dynamic palette color id out of range: "+s))
if(!(s<q))return A.d(r,s)
o[s]=r[s]}return o},
nK(a,b){var s,r,q,p,o,n,m,l=A.c([],t.cD),k=t.S,j=new A.h1(l,a,A.a4(k))
j.$2(b,0)
s=A.t(k,k)
for(k=a.d,r=k.length,q=0;q<r;++q){p=k[q]
o=s.l(0,p)
s.n(0,p,(o==null?0:o)+1)}k=s.$ti.j("Y<1>")
n=A.n(new A.Y(s,k),k.j("m.E"))
B.a.J(n,new A.h2(s))
m=0
for(;;){k=n.length
if(!(m<k&&l.length<4))break
if(!(m<k))return A.d(n,m)
j.$2(n[m],1+m);++m}return l},
nh(a,b,c){var s,r,q,p,o,n,m,l=A.c([],t.cD),k=t.S,j=new A.fn(a,A.a4(k),l)
j.$2(b,0)
s=a.c
j.$2(A.O(s)?A.jt(s,B.k,"white"):0,1)
r=A.t(k,k)
for(k=a.d,s=k.length,q=0;q<s;++q){p=k[q]
o=r.l(0,p)
r.n(0,p,(o==null?0:o)+1)}k=r.$ti.j("Y<1>")
n=A.n(new A.Y(r,k),k.j("m.E"))
B.a.J(n,new A.fo(r))
for(m=0;k=n.length,m<Math.min(8,k);++m){if(!(m<k))return A.d(n,m)
j.$2(n[m],2+m)}if(s<=4096&&k<=64)for(m=0;m<n.length;++m)j.$2(n[m],2+m)
return l},
jA(a,b){if(A.O(b))return A.cE(b,a)!=null
return a>=0&&a<A.L(b)},
cF(a,b,c){var s
if(A.jA(a,b))return
s="Color "+a+" is not available in "+b.b
if(c)throw A.b(A.ar(s))
throw A.b(A.az(s))},
o6(a){var s,r,q,p=a.a,o=a.b
A.jL(p,o,!1)
s=a.d
r=s.length
if(r!==p*o)throw A.b(B.rL)
for(p=a.c,q=0;q<r;++q)A.cF(s[q],p,!1)
o=a.e
if(o!=null)A.cF(o,p,!1)},
jL(a,b,c){if(a>=1&&b>=1&&a<=256&&b<=256)return
if(c)throw A.b(B.u1)
throw A.b(B.tp)},
nm(a,b){var s,r,q,p,o,n,m,l,k,j,i=a.a,h=a.b
for(s=a.d,r=s.length,q=h,p=i,o=-1,n=-1,m=0;m<h;++m)for(l=m*i,k=0;k<i;++k){j=l+k
if(!(j>=0&&j<r))return A.d(s,j)
if(s[j]===b)continue
p=Math.min(p,k)
q=Math.min(q,m)
o=Math.max(o,k)
n=Math.max(n,m)}if(o<p||n<q)return null
return new A.C(p,q,o-p+1,n-q+1)},
nt(a3,a4){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a=a3.d,a0=a.length,a1=A.N(a0,!1,!1,t.y),a2=A.c([],t._)
for(s=a3.a,r=a3.b,q=t.t,p=0;p<a0;++p){if(a1[p]||a[p]===a4)continue
o=A.c([p],q)
B.a.n(a1,p,!0)
for(n=r,m=s,l=-1,k=-1;j=o.length,j!==0;){if(0>=j)return A.d(o,-1)
i=o.pop()
h=B.b.a0(i,s)
g=B.b.T(i,s)
m=Math.min(m,h)
n=Math.min(n,g)
l=Math.max(l,h)
k=Math.max(k,g)
for(f=0;f<8;++f){e=B.qW[f]
d=h+e[0]
c=g+e[1]
if(d<0||c<0||d>=s||c>=r)continue
b=c*s+d
if(!(b>=0&&b<a0))return A.d(a1,b)
if(a1[b]||a[b]===a4)continue
B.a.n(a1,b,!0)
B.a.k(o,b)}}B.a.k(a2,new A.C(m,n,l-m+1,k-n+1))}B.a.J(a2,new A.fu())
return a2},
dp(a){var s=A.n(a,t.c)
B.a.J(s,new A.hf())
return s},
dn(a){var s,r,q,p,o,n,m,l,k
for(s=J.v(a),r=0;r<s.gm(a);r=q)for(q=r+1,p=q;p<s.gm(a);++p){o=s.l(a,r)
n=s.l(a,p)
m=o.a
l=n.a
k=!1
if(m<l+n.c)if(m+o.c>l){m=o.b
l=n.b
o=m<l+n.d&&m+o.d>l}else o=k
else o=k
if(o)return!1}return!0},
hD(a,b,c,d,e){var s,r,q,p,o=b.a,n=!0
if(o>=0){s=b.b
if(s>=0){r=b.c
if(r>0){n=b.d
n=n<=0||o+r>c||s+n>d}}}if(n)throw A.b(B.t4)
q=e?A.ca(c):8
p=e?A.ca(d):8
a.h(o,q)
n=b.b
a.h(n,p)
if(!e){a.h(b.c-1,q)
a.h(b.d-1,p)
return}a.h(b.c-1,A.ca(c-o))
a.h(b.d-1,A.ca(d-n))},
jF(a,b,c,d){var s,r,q,p,o=d?A.ca(b):8,n=d?A.ca(c):8,m=a.i(o),l=a.i(n)
if(m>=b||l>=c)throw A.b(B.uX)
s=d?A.ca(b-m):o
r=d?A.ca(c-l):n
q=a.i(s)+1
p=a.i(r)+1
if(m+q>b||l+p>c)throw A.b(B.tI)
return new A.C(m,l,q,p)},
la(a,b,c){A.hE(a,b.a-c.a)
A.hE(a,b.b-c.b)
A.hE(a,b.c-c.c)
A.hE(a,b.d-c.d)},
hE(a,b){a.R(b<0?-b*2-1:b*2)},
o2(a,b,c,d,e,f){var s=A.c([],t.s)
if(f!=null)s.push(f)
if(d)s.push("hybrid")
else if(b)s.push("common")
if(c)s.push("delta")
if(e)s.push("shared")
if(s.length===0)return a.b
return a.b+"-"+B.a.ad(s,"-")},
ca(a){if(a<=1)return 0
return B.b.gv(a-1)},
kN(a,b){var s,r,q,p,o,n,m,l,k,j,i,h,g,f=A.c([],t.t)
for(s=b.d,r=b.b,q=a.a,p=b.a,o=a.d,n=b.c,m=o.length,l=A.q(o),k=l.c,l=l.j("bi<1>"),j=0;j<s;++j){i=(r+j)*q+p
h=i+n
A.ce(i,h,m)
g=new A.bi(o,i,h,l)
g.b2(o,i,h,k)
B.a.C(f,g)}return f},
aI(a,b,c){var s
A:{if(B.d===a||B.b2===a){s=b
break A}if(B.b1===a||B.b3===a){s=c
break A}s=null}return s},
jK(a,b,c,d){var s,r,q,p,o,n,m=A.c([],t.t)
switch(d.a){case 0:s=A.n(a,t.S)
return s
case 1:for(r=0;r<b;++r)for(q=0;q<c;++q){s=q*b+r
if(!(s>=0&&s<a.length))return A.d(a,s)
B.a.k(m,a[s])}return m
case 2:for(r=b-1,q=0;q<c;++q)if((q&1)===0)for(s=q*b,p=0;p<b;++p){o=s+p
if(!(o>=0&&o<a.length))return A.d(a,o)
B.a.k(m,a[o])}else for(s=q*b,p=r;p>=0;--p){o=s+p
if(!(o>=0&&o<a.length))return A.d(a,o)
B.a.k(m,a[o])}return m
case 3:for(q=c-1,r=0;r<b;++r)if((r&1)===0)for(n=0;n<c;++n){s=n*b+r
if(!(s>=0&&s<a.length))return A.d(a,s)
B.a.k(m,a[s])}else for(n=q;n>=0;--n){s=n*b+r
if(!(s>=0&&s<a.length))return A.d(a,s)
B.a.k(m,a[s])}return m}},
fP(a,b,c,d){var s,r,q,p,o,n,m=t.S,l=A.N(b*c,0,!1,m)
switch(d.a){case 0:m=A.n(a,m)
return m
case 1:for(s=0,r=0;r<b;++r)for(q=0;q<c;++q,s=p){p=s+1
if(!(s>=0&&s<a.length))return A.d(a,s)
B.a.n(l,q*b+r,a[s])}return l
case 2:for(r=b-1,s=0,q=0;q<c;++q)if((q&1)===0)for(m=q*b,o=0;o<b;++o,s=p){p=s+1
if(!(s>=0&&s<a.length))return A.d(a,s)
B.a.n(l,m+o,a[s])}else for(m=q*b,o=r;o>=0;--o,s=p){p=s+1
if(!(s>=0&&s<a.length))return A.d(a,s)
B.a.n(l,m+o,a[s])}return l
case 3:for(q=c-1,s=0,r=0;r<b;++r)if((r&1)===0)for(n=0;n<c;++n,s=p){p=s+1
if(!(s>=0&&s<a.length))return A.d(a,s)
B.a.n(l,n*b+r,a[s])}else for(n=q;n>=0;--n,s=p){p=s+1
if(!(s>=0&&s<a.length))return A.d(a,s)
B.a.n(l,n*b+r,a[s])}return l}},
a6(a){if(a<=1)return 0
return B.b.gv(a-1)},
lO(a){var s,r,q
for(s=1;s<a;)s=s<<1>>>0
r=s*2
q=t.S
return new A.iW(s,A.N(r,0,!1,q),A.N(r,-1,!1,q))},
k1(a,b,c,d){var s
if(c>=a)s=c===a&&d>b
else s=!0
if(s)return new A.bT(c,d)
return new A.bT(a,b)},
iZ(a,b,c,d){var s,r=t.fx,q=t.S,p=A.t(t.gf,q)
for(s=0;s<b.length;++s)p.n(0,b[s],s)
return new A.iY(b,a,d,c,p,A.t(t.e9,r),A.t(t.dw,r),A.t(t.N,q))},
aV:function aV(a,b){this.a=a
this.b=b},
a5:function a5(a,b){this.a=a
this.b=b},
fk:function fk(a,b,c,d,e,f){var _=this
_.a=a
_.b=null
_.c=b
_.d=c
_.e=d
_.f=e
_.r=f
_.w=!1},
fH:function fH(){},
fG:function fG(a,b,c,d,e){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e},
hl:function hl(){},
fp:function fp(a,b,c,d,e){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e},
he:function he(a,b){this.a=a
this.b=b},
hq:function hq(){},
hr:function hr(a){this.a=a},
hs:function hs(a){this.a=a},
ht:function ht(a,b){this.a=a
this.b=b},
hu:function hu(a,b){this.a=a
this.b=b},
hv:function hv(){},
hw:function hw(a){this.a=a},
hx:function hx(a){this.a=a},
hy:function hy(a){this.a=a},
hp:function hp(a,b,c){this.a=a
this.b=b
this.c=c},
hn:function hn(a){this.a=a},
ho:function ho(a){this.a=a},
fz:function fz(a,b,c){this.a=a
this.b=b
this.c=c},
fA:function fA(a){this.a=a},
fB:function fB(a){this.a=a},
fC:function fC(a){this.a=a},
fD:function fD(a){this.a=a},
fE:function fE(a){this.a=a},
fx:function fx(a){this.a=a},
fy:function fy(a){this.a=a},
fU:function fU(a){this.a=a},
fr:function fr(a,b){this.a=a
this.b=b},
h0:function h0(a,b){this.a=a
this.b=b},
h_:function h_(){},
fm:function fm(){},
fX:function fX(a){this.a=a},
fQ:function fQ(a){this.a=a},
fZ:function fZ(a,b,c){this.a=a
this.b=b
this.c=c},
fY:function fY(a){this.a=a},
fs:function fs(a){this.a=a},
hh:function hh(a,b){this.a=a
this.b=b},
hg:function hg(a){this.a=a},
fV:function fV(a,b){this.a=a
this.b=b},
fW:function fW(a){this.a=a},
h4:function h4(a){this.a=a},
hi:function hi(){},
hj:function hj(){},
hk:function hk(a){this.a=a},
ha:function ha(a){this.a=a},
hb:function hb(a,b,c){this.a=a
this.b=b
this.c=c},
fq:function fq(a){this.a=a},
fl:function fl(a){this.a=a},
fw:function fw(a){this.a=a},
fR:function fR(){},
fS:function fS(){},
hA:function hA(a){this.a=a},
hB:function hB(){},
hC:function hC(){},
fT:function fT(a){this.a=a},
fF:function fF(a){this.a=a},
h1:function h1(a,b,c){this.a=a
this.b=b
this.c=c},
h2:function h2(a){this.a=a},
fn:function fn(a,b,c){this.a=a
this.b=b
this.c=c},
fo:function fo(a){this.a=a},
fu:function fu(){},
h8:function h8(){},
h9:function h9(){},
fL:function fL(){},
fM:function fM(){},
fN:function fN(){},
fO:function fO(){},
fI:function fI(){},
fJ:function fJ(){},
fK:function fK(){},
h6:function h6(){},
h7:function h7(){},
hf:function hf(){},
bZ:function bZ(a,b){this.a=a
this.b=b},
e4:function e4(a,b){this.a=a
this.b=b},
iU:function iU(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.d=d},
cp:function cp(a,b,c){this.a=a
this.b=b
this.c=c},
f0:function f0(a){this.a=a},
cT:function cT(a,b){var _=this
_.a=a
_.b=b
_.c=!1
_.e=_.d=null},
bX:function bX(a,b,c){this.a=a
this.b=b
this.c=c},
cS:function cS(a,b,c){this.a=a
this.b=b
this.c=c},
e3:function e3(a,b){this.a=a
this.b=b},
e2:function e2(a,b,c){this.a=a
this.b=b
this.c=c},
iV:function iV(a,b){this.a=a
this.b=b},
iW:function iW(a,b,c){this.a=a
this.b=b
this.c=c},
bk:function bk(a,b){this.a=a
this.b=b},
bj:function bj(a,b,c,d,e){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e},
f1:function f1(a,b){this.a=a
this.b=b},
e5:function e5(a,b){this.a=a
this.b=b},
bY:function bY(a,b,c,d,e){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e},
bW:function bW(a,b,c,d,e){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e},
cn:function cn(a,b){this.a=a
this.b=b},
C:function C(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.d=d},
av:function av(a,b,c){this.a=a
this.b=b
this.c=c},
iX:function iX(a,b){this.a=a
this.b=b},
aC:function aC(a,b,c){this.a=a
this.b=b
this.c=c},
f_:function f_(a,b){this.a=a
this.b=b},
bb:function bb(a,b){this.a=a
this.b=b},
bC:function bC(a,b,c){this.a=a
this.b=b
this.c=c},
iT:function iT(a,b){this.a=a
this.b=b},
iS:function iS(a,b){this.a=a
this.b=b},
cU:function cU(a,b,c){this.a=a
this.b=b
this.c=c},
co:function co(a,b,c,d,e){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e},
bc:function bc(a,b){this.a=a
this.b=b},
e1:function e1(a,b){this.a=a
this.b=b},
iY:function iY(a,b,c,d,e,f,g,h){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e
_.f=f
_.r=g
_.w=h
_.z=_.y=_.x=null
_.ch=_.ay=_.ax=_.at=_.as=_.Q=!1
_.dy=_.dx=_.db=_.cy=_.cx=_.CW=null},
bl:function bl(a,b,c,d,e){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e},
ag:function ag(a){this.a=a
this.c=this.b=0},
iR:function iR(a,b){this.a=a
this.b=b
this.c=0},
bd(a,b){var s,r,q,p,o,n,m,l=null,k=a instanceof A.af,j=k?a.c:l
if(k)return new A.cq(1,j.length,0,0)
k=a instanceof A.aL
s=k?a.r:l
if(k)return new A.cq(1,0,new A.bO(s).gm(0),0)
k=a instanceof A.aK
if(k){r=a.e
q=a.f}else{q=l
r=q}if(k){if(typeof r!=="number")return r.b1()
if(typeof q!=="number")return A.mb(q)
return new A.cq(1,0,0,r*q)}if(a instanceof A.aJ){p=a.c
k=b}else{p=l
k=!1}if(k){for(k=p.length,o=B.b6,n=0;n<k;++n){m=A.bd(p[n],!0)
o=new A.cq(o.a+m.a,o.b+m.b,o.c+m.c,o.d+m.d)}return o}return B.b6},
b5(a){return Math.min(16,Math.max(1,B.b.t(a+7,8)))},
or(a,b){var s,r
$.dq.n(0,a,b)
for(s=A.w($.dq).j("Y<1>");$.dq.a>32;){r=new A.Y($.dq,s).gD(0)
if(!r.p())A.k(A.bo())
$.dq.ap(0,r.gu())}},
on(a){var s,r,q,p,o,n,m=$.dr.l(0,a)
if(m!=null)return m
s=null
try{s=A.oL(a,B.wD)}catch(q){p=A.aE(q)
if(p instanceof A.H){r=p
throw A.b(A.az("MCOtxt: "+r.b))}else throw q}o=new A.f3(s.b,s.c)
$.dr.n(0,a,o)
for(p=A.w($.dr).j("Y<1>");$.dr.a>64;){n=new A.Y($.dr,p).gD(0)
if(!n.p())A.k(A.bo())
$.dr.ap(0,n.gu())}return o},
ou(a,b,c){var s,r,q
for(s=b.length,r=0;r<c;++r){q=r>>>3
if(!(q<s))return A.d(b,q)
a.h(B.b.bn(b[q],7-(r&7))&1,1)}},
oq(a,b){var s,r,q,p,o,n
if(b>a.b-a.c)throw A.b(B.aU)
s=b+7>>>3
r=new Uint8Array(s)
for(q=0;q<b;++q)if(a.i(1)!==0){p=q>>>3
if(!(p<s))return A.d(r,p)
o=r[p]
n=B.b.P(1,7-(q&7))
if(!(p<s))return A.d(r,p)
r[p]=(o|n)>>>0}return r},
jP(a){var s,r,q
for(s=a.length,r=0;r<a.length;a.length===s||(0,A.l)(a),++r){q=a[r]
if(!q.b)continue
if(q instanceof A.aK)return!0
if(q instanceof A.aJ&&A.jP(q.c))return!0}return!1},
jQ(a8,a9,b0,b1,b2){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5=null,a6=a8.a,a7=Math.max(a9,b0)
A.lm(a6,b2,a7)
s=new A.i8(a9,b0)
A:{r=a8 instanceof A.R
q=r?a8.c:a5
if(r){s.$1(q)
if(a6.b==null)throw A.b(B.rP)
break A}p=a8 instanceof A.ae
o=a5
if(p){n=a8.c
m=a8.d
o=m
l=n}else l=a5
if(p){s.$1(l)
s.$1(o)
break A}a6=a8 instanceof A.cG
k=a5
j=a5
if(a6){i=a8.c
k=a8.d
j=a8.e}else i=a5
if(a6){s.$1(i)
s.$1(k)
s.$1(j)
a6=J.c2(i)
if(a6.H(i,k)||a6.H(i,j)||J.ah(k,j))throw A.b(B.t6)
break A}a6=a8 instanceof A.af
if(a6){h=a8.c
g=a8.d}else{g=a5
h=g}if(a6){a6=h.length
if(a6<(g?3:2))throw A.b(B.rN)
for(f=0;f<a6;++f)s.$1(h[f])
break A}p=a8 instanceof A.as
o=a5
e=a5
if(p){n=a8.c
m=a8.d
e=a8.e
o=m
l=n}else l=a5
if(p){s.$1(l)
s.$1(o)
if(e!==0){if(typeof e!=="number")return e.eX()
a6=Math.abs(e)>a7}else a6=!0
if(a6)throw A.b(B.ti)
break A}a6=a8 instanceof A.aL
d=a6?a8:a5
if(a6){s.$1(d.c)
c=d.d
if(c!=null)a6=c<1||c>a9
else a6=!1
if(a6)throw A.b(B.tl)
a6=d.e
if(a6<1||a6>a7)throw A.b(B.rE)
break A}a6=a8 instanceof A.aK
b=a5
a=a5
a0=a5
a1=a5
a2=a5
if(a6){a3=a8.c
b=a8.d
a=a8.e
a0=a8.f
a1=a8.r
a2=a8.w}else a3=a5
if(a6){s.$1(new A.h(a3,b))
if(typeof a!=="number")return a.aj()
a6=!0
if(a>=1)if(a<=256){if(typeof a0!=="number")return a0.aj()
a6=a0<1||a0>256}if(a6)throw A.b(B.tq)
a6=a1.length
if(typeof a0!=="number")return A.mb(a0)
if(a6!==a*a0)throw A.b(B.tw)
if(a2!=null)A.hG(b1,a2)
for(f=0;f<a6;++f)A.hG(b1,a1[f])
break A}a6=a8 instanceof A.aJ
a4=a6?a8.c:a5
if(a6){if(a4.length===0)throw A.b(B.c9)
for(a6=A.ay(a4),a7=a6.j("x(1)").a(new A.i7()),r=B.a.gD(a4),a6=new A.bx(r,a7,a6.j("bx<1>"));a6.p();){a7=r.gu()
if(a7 instanceof A.aK)throw A.b(B.t3)
A.jQ(a7,a9,b0,b1,b2)}}}},
lm(a,b,c){var s
A.jR(a.a,b,"fill")
A.jR(a.b,b,"stroke")
s=a.c
if(s<1||s>c)throw A.b(B.tf)},
jR(a,b,c){var s
if(a!=null)s=a<0||a>=b
else s=!1
if(s)throw A.b(A.az("Invalid v4 "+c+" palette index"))},
ew(a6,a7){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1=null,a2=new A.i5(),a3=a6 instanceof A.R,a4=a1,a5=!1
if(a3){s=a6.c
a5=a7 instanceof A.R
if(a5)a4=a7.c
r=a7}else{s=a1
r=s}if(a5)return a2.$2(s,a4)
q=a1
p=a1
o=a1
a5=!1
if(a6 instanceof A.ae){n=!0
m=t.fO
l=a6.c
q=a6.d
if(a3)a5=r
else{a5=a7
a3=n
r=a5}a5=a5 instanceof A.ae
if(a5){if(a3)k=r
else{k=a7
a3=n
r=k}p=m.a(k).c
if(a3)k=r
else{k=a7
a3=n
r=k}o=m.a(k).d}}else l=a1
if(a5){j=a2.$2(l,p)
a5=j.a
m=j.b
return new A.h(q.a+a5,q.b+m).H(0,o)?j:a1}a4=a1
a5=!1
if(a6 instanceof A.aA){n=!0
if(a3)a5=r
else{a5=a7
a3=n
r=a5}a5=a5 instanceof A.aA
if(a5){if(a3)m=r
else{m=a7
a3=n
r=m}t.ed.a(m)
a4=m}s=a6}else s=a1
if(a5){j=a2.$2(s.c,a4.c)
a5=s.d
m=j.a
k=j.b
if(new A.h(a5.a+m,a5.b+k).H(0,a4.d)){a5=s.e
k=new A.h(a5.a+m,a5.b+k).H(0,a4.e)
a5=k}else a5=!1
return a5?j:a1}a4=a1
a5=!1
if(a6 instanceof A.ai){n=!0
if(a3)a5=r
else{a5=a7
a3=n
r=a5}a5=a5 instanceof A.ai
if(a5){if(a3)m=r
else{m=a7
a3=n
r=m}t.eC.a(m)
a4=m}s=a6}else s=a1
if(a5){j=a2.$2(s.c,a4.c)
a5=s.d
m=j.a
k=j.b
if(new A.h(a5.a+m,a5.b+k).H(0,a4.d)){a5=s.e
k=new A.h(a5.a+m,a5.b+k).H(0,a4.e)
a5=k}else a5=!1
return a5?j:a1}a4=a1
a5=!1
if(a6 instanceof A.af){n=!0
if(a3)a5=r
else{a5=a7
a3=n
r=a5}a5=a5 instanceof A.af
if(a5){if(a3)m=r
else{m=a7
a3=n
r=m}t.eU.a(m)
a4=m}s=a6}else s=a1
if(a5){if(s.d!==a4.d||s.c.length!==a4.c.length)return a1
a5=s.c
m=B.a.gA(a5)
k=a4.c
j=a2.$2(m,B.a.gA(k))
for(m=a5.length,i=j.a,h=j.b,g=k.length,f=1;f<m;++f){e=a5[f]
if(!(f<g))return A.d(k,f)
d=k[f]
if(!(d.a===e.a+i&&d.b===e.b+h))return a1}return j}a4=a1
a5=!1
if(a6 instanceof A.as){n=!0
if(a3)a5=r
else{a5=a7
a3=n
r=a5}a5=a5 instanceof A.as
if(a5){if(a3)m=r
else{m=a7
a3=n
r=m}t.bn.a(m)
a4=m}s=a6}else s=a1
if(a5){if(s.e!==a4.e||s.f!==a4.f)return a1
j=a2.$2(s.c,a4.c)
a5=s.d
return new A.h(a5.a+j.a,a5.b+j.b).H(0,a4.d)?j:a1}a4=a1
a5=!1
if(a6 instanceof A.aJ){if(a3)a5=r
else{a5=a7
r=a5
a3=!0}a5=a5 instanceof A.aJ
if(a5){m=a3?r:a7
t.aR.a(m)
a4=m}s=a6}else s=a1
if(a5){a5=s.c
m=A.q(a5)
k=m.j("a3<1>")
c=A.n(new A.a3(a5,m.j("x(1)").a(new A.i3()),k),k.j("m.E"))
a5=a4.c
m=A.q(a5)
k=m.j("a3<1>")
b=A.n(new A.a3(a5,m.j("x(1)").a(new A.i4()),k),k.j("m.E"))
if(c.length!==b.length)return a1
for(a=a1,f=0;f<c.length;++f){a5=c[f]
m=a5.a
if(!(f<b.length))return A.d(b,f)
k=b[f]
i=k.a
if(!(i.a==m.a&&i.b==m.b&&i.c===m.c))return a1
a0=A.ew(a5,k)
if(a0==null)return a1
if(a==null)a=a0
if(!(a0.a===a.a&&a0.b===a.b))return a1}return a}return a1},
li(a){var s=a.c,r=a.d,q=a.e
if(q.H(0,new A.h(s.a,r.b)))return new A.cP(s,r,!1)
if(q.H(0,new A.h(r.a,s.b)))return new A.cP(s,r,!0)
return null},
ol(a){var s,r,q,p,o=null,n=a.d,m=n.a,l=a.c,k=l.a,j=m-k,i=n.b,h=l.b,g=i-h,f=Math.sqrt(j*j+g*g)
if(f===0)return o
s=a.e
r=((s.a-(k+m)/2)*-g+(s.b-(h+i)/2)*j)/f
i=Math.abs(r)
q=B.f.bF(i)
if(q<=0)return o
if(Math.abs(i-q)>1e-9)return o
m=r<0
p=A.lj(l,n,m?-q:q)
if(p==null)return o
if(!p.H(0,s))return o
if(Math.abs(A.om(l,n,p)-i)>1e-9)return o
return new A.dP(q,m)},
lj(a,b,c){var s,r,q,p,o=b.a,n=a.a,m=o-n,l=b.b,k=a.b,j=l-k,i=Math.sqrt(m*m+j*j)
if(i===0)return null
s=(n+o)/2+-j/i*c
r=(k+l)/2+m/i*c
q=B.f.bF(s)
p=B.f.bF(r)
if(Math.abs(s-q)>1e-9||Math.abs(r-p)>1e-9)return null
return new A.h(q,p)},
om(a,b,c){var s=b.a,r=a.a,q=s-r,p=b.b,o=a.b,n=p-o,m=Math.sqrt(q*q+n*n)
if(m===0)return 0
return Math.abs(((c.a-(r+s)/2)*-n+(c.b-(o+p)/2)*q)/m)},
lk(a){var s,r,q,p,o,n,m=B.a.gA(a).a,l=B.a.gA(a).b
for(s=A.X(a,1,null,A.q(a).c),r=s.$ti,s=new A.P(s,s.gm(0),r.j("P<p.E>")),r=r.j("p.E"),q=l,p=m;s.p();){o=s.d
if(o==null)o=r.a(o)
n=o.a
m=Math.min(m,n)
p=Math.max(p,n)
o=o.b
l=Math.min(l,o)
q=Math.max(q,o)}return new A.dR([q-l+1,p-m+1,m,l])},
a7(a,b,c,d,e,f){a.h(A.bI(b.a,f),c)
a.h(A.bI(b.b,e),d)},
ot(a,b,c){var s=b===c
if(s&&b<=64){a.h(0,2)
a.h(b-1,6)
return}if(b<=32&&c<=32){a.h(1,2)
a.h(b-1,5)
a.h(c-1,5)
return}if(b<=64&&c<=64){a.h(2,2)
a.h(b-1,6)
a.h(c-1,6)
return}a.h(3,2)
if(s){a.h(0,1)
a.h(b-1,8)
return}a.h(1,1)
a.h(b-1,8)
a.h(c-1,8)},
op(a){var s,r,q=a.i(2),p=A.bS(),o=A.bS()
switch(q){case 0:p.sG(a.i(6)+1)
o.sG(p.E())
break
case 1:p.sG(a.i(5)+1)
o.sG(a.i(5)+1)
s=p.E()
r=o.E()
if(s==null?r==null:s===r)throw A.b(B.vT)
break
case 2:p.sG(a.i(6)+1)
o.sG(a.i(6)+1)
s=p.E()
r=o.E()
if(s==null?r!=null:s!==r){s=p.E()
if(typeof s!=="number")return s.aa()
if(s<=32){s=o.E()
if(typeof s!=="number")return s.aa()
s=s<=32}else s=!1}else s=!0
if(s)throw A.b(B.vd)
break
case 3:if(a.i(1)===0){p.sG(a.i(8)+1)
o.sG(p.E())
s=p.E()
if(typeof s!=="number")return s.aa()
if(s<=64)throw A.b(B.ub)}else{p.sG(a.i(8)+1)
o.sG(a.i(8)+1)
s=p.E()
r=o.E()
if(s==null?r!=null:s!==r){s=p.E()
if(typeof s!=="number")return s.aa()
if(s<=64){s=o.E()
if(typeof s!=="number")return s.aa()
s=s<=64}else s=!1}else s=!0
if(s)throw A.b(B.vr)}break}s=p.E()
return new A.dO(o.E(),s)},
y(a,b,c){var s=a.i(b)
if(s>=c+A.b5(c)*2)throw A.b(B.j)
return s-A.b5(c)},
ll(a,b,c){var s=a.i(b)
if(s>=c)throw A.b(B.j)
return s},
os(a,b,c){if(!A.bJ(a.a,b)||!A.bJ(a.b,c))throw A.b(B.j)},
ex(a,b,c,d){var s=c!=null
a.h(s?1:0,1)
if(s){if(c<0||c>=b.d.length)A.k(B.cd)
s=b.d
if(c>>>0!==c||c>=s.length)return A.d(s,c)
a.h(A.hG(b.e,s[c]),d)}},
bJ(a,b){var s=A.b5(b)
return a>=-s&&a<b+s},
bI(a,b){if(!A.bJ(a,b))throw A.b(B.i)
return a+A.b5(b)},
hG(a,b){var s
if(!A.O(a)){if(b<0||b>=J.J(A.di(a)))throw A.b(A.az("Color "+b+" is outside fixed profile "+a.q(0)))
return b}s=A.cE(a,b)
if(s==null)throw A.b(A.az("Color "+b+" is outside dynamic profile "+a.q(0)))
return s},
bt(a){return a>=0?a<<1>>>0:(-a<<1>>>0)-1},
bK(a){return(a&1)===0?a>>>1:-(a+1>>>1)},
oo(a,b){return new Uint8Array(0)},
lP(a,b){return new A.j_(a,b==null?a.length*8:b)},
py(a,b,c,d,e,f){var s,r=f.length,q=A.cd(a,b,c,d,e,r)
for(s=0;s<r;++s){q=q+f[s]&536870911
q=q+((q&524287)<<10)&536870911
q^=q>>>6}q=q+((q&67108863)<<3)&536870911
q^=q>>>11
return q+((q&16383)<<15)&536870911},
px(a){var s,r,q,p,o,n,m,l=u.j,k=new A.bh("")
for(s=a.length,r=0,q=0,p=0;p<s;++p){r=(r|B.b.P(a[p],q))>>>0
q+=8
if(q>13){o=r&8191
if(o>88){r=r>>>13
q-=13}else{o=r&16383
r=r>>>14
q-=14}n=A.M(l.charCodeAt(B.b.a0(o,91)))
n=k.a+=n
m=o/91|0
if(!(m<91))return A.d(l,m)
k.a=n+A.M(l.charCodeAt(m))}}if(q>0){s=A.M(l.charCodeAt(B.b.a0(r,91)))
s=k.a+=s
if(q>7||r>90){n=r/91|0
if(!(n<91))return A.d(l,n)
k.a=s+A.M(l.charCodeAt(n))}}s=k.a
return s.charCodeAt(0)==0?s:s},
pw(a){var s,r,q,p,o,n,m,l=A.c([],t.t)
for(s=new A.d_(a),r=t.e8,s=new A.P(s,s.gm(0),r.j("P<Z.E>")),r=r.j("Z.E"),q=0,p=0,o=-1;s.p();){n=s.d
if(n==null)n=r.a(n)
m=$.mB().l(0,n)
if(m==null)throw A.b(B.vk)
if(o<0)o=m
else{o+=m*91
q|=B.b.P(o,p)
p+=(o&8191)>88?13:14
while(p>=8){B.a.k(l,q&255)
q=q>>>8
p-=8}o=-1}}if(o>=0)B.a.k(l,(q|B.b.P(o,p))&255)
return new Uint8Array(A.aD(l))},
f2:function f2(){var _=this
_.d=_.c=_.b=_.a=0},
cq:function cq(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.d=d},
hF:function hF(){},
hP:function hP(){},
hQ:function hQ(a,b,c,d,e,f,g,h,i,j,k){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e
_.f=f
_.r=g
_.w=h
_.x=i
_.y=j
_.z=k},
hY:function hY(a,b){this.a=a
this.b=b},
hZ:function hZ(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.d=d},
i_:function i_(a,b){this.a=a
this.b=b},
hX:function hX(a,b,c,d,e,f){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e
_.f=f},
i9:function i9(){},
hJ:function hJ(){},
hR:function hR(){},
hS:function hS(){},
hH:function hH(){},
hI:function hI(){},
hK:function hK(){},
hT:function hT(a,b){this.a=a
this.b=b},
hO:function hO(a){this.a=a},
hN:function hN(){},
hL:function hL(){},
hM:function hM(){},
hV:function hV(a){this.a=a},
hU:function hU(a,b){this.a=a
this.b=b},
i2:function i2(a,b){this.a=a
this.b=b},
i1:function i1(a,b,c){this.a=a
this.b=b
this.c=c},
i0:function i0(a){this.a=a},
hW:function hW(a){this.a=a},
i6:function i6(){},
i8:function i8(a,b){this.a=a
this.b=b},
i7:function i7(){},
i5:function i5(){},
i3:function i3(){},
i4:function i4(){},
iz:function iz(a,b){this.a=a
this.b=b},
be:function be(a,b,c,d){var _=this
_.a=a
_.b=b
_.c=c
_.d=d},
f3:function f3(a,b){this.a=a
this.b=b},
I:function I(a){var _=this
_.a=a
_.d=_.c=_.b=0},
j_:function j_(a,b){this.a=a
this.b=b
this.c=0},
j0:function j0(a){this.a=a
this.b=0},
e6:function e6(a,b,c,d,e,f,g){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e
_.f=f
_.r=g},
f4:function f4(a,b){this.a=a
this.b=b},
ln(a,b,c,d,e,f,g){return new A.aK(f,g,e,a,A.S(b,t.S),c,B.w0,d)},
ez(a,b,c){var s=A.S(a,t.A)
return new A.aJ(s,b==null?A.ov(a):b,c)},
ov(a){var s,r,q=a.length
if(q===0)return B.w_
for(s=0;s<q;++s){r=a[s]
if(r.b)return r.a}return B.a.gA(a).a},
bL:function bL(a,b){this.a=a
this.b=b},
h:function h(a,b){this.a=a
this.b=b},
aW:function aW(a,b,c){this.a=a
this.b=b
this.c=c},
E:function E(){},
R:function R(a,b,c){this.c=a
this.a=b
this.b=c},
ae:function ae(a,b,c,d){var _=this
_.c=a
_.d=b
_.a=c
_.b=d},
cG:function cG(){},
aA:function aA(a,b,c,d,e){var _=this
_.c=a
_.d=b
_.e=c
_.a=d
_.b=e},
ai:function ai(a,b,c,d,e){var _=this
_.c=a
_.d=b
_.e=c
_.a=d
_.b=e},
af:function af(a,b,c,d){var _=this
_.c=a
_.d=b
_.a=c
_.b=d},
ic:function ic(a,b){this.a=a
this.b=b},
as:function as(a,b,c,d,e,f){var _=this
_.c=a
_.d=b
_.e=c
_.f=d
_.a=e
_.b=f},
bM:function bM(a,b){this.a=a
this.b=b},
aL:function aL(a,b,c,d,e,f,g){var _=this
_.c=a
_.d=b
_.e=c
_.f=d
_.r=e
_.a=f
_.b=g},
aK:function aK(a,b,c,d,e,f,g,h){var _=this
_.c=a
_.d=b
_.e=c
_.f=d
_.r=e
_.w=f
_.a=g
_.b=h},
aJ:function aJ(a,b,c){this.c=a
this.a=b
this.b=c},
ia:function ia(a,b){this.a=a
this.b=b},
ib:function ib(a){this.a=a},
ey:function ey(a,b,c,d,e,f,g,h){var _=this
_.a=a
_.b=b
_.c=c
_.d=d
_.e=e
_.f=f
_.r=g
_.w=h},
f8:function f8(a){this.a=a},
f6:function f6(a,b,c,d){var _=this
_.a=a
_.c=b
_.d=c
_.e=d},
q2(a){t.i.a(a)
return A.c([a.a,a.b],t.t)},
qm(b8){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0,b1,b2,b3,b4,b5,b6=null,b7="type"
t.A.a(b8)
s=b8.a
r=t.N
q=t.X
p=A.cD(["style",A.cD(["fill",s.a,"stroke",s.b,"width",s.c],r,t.h6),"visible",b8.b],r,q)
s=b8 instanceof A.R
o=s?b8.c:b6
if(s){s=A.t(r,q)
s.n(0,b7,"dot")
s.n(0,"point",A.c([o.a,o.b],t.t))
s.C(0,p)
return s}n=b8 instanceof A.ae
m=b6
if(n){l=b8.c
k=b8.d
m=k
j=l}else j=b6
if(n){s=A.t(r,q)
s.n(0,b7,"line")
r=t.t
s.n(0,"start",A.c([j.a,j.b],r))
s.n(0,"end",A.c([m.a,m.b],r))
s.C(0,p)
return s}i=b8 instanceof A.aA
h=b6
g=b6
if(i){f=b8.c
e=b8.d
d=b8.e
g=d
h=e
c=f}else c=b6
if(i){s=A.t(r,q)
s.n(0,b7,"rect")
r=t.t
s.n(0,"first",A.c([c.a,c.b],r))
s.n(0,"second",A.c([h.a,h.b],r))
s.n(0,"third",A.c([g.a,g.b],r))
s.C(0,p)
return s}i=b8 instanceof A.ai
h=b6
g=b6
if(i){f=b8.c
e=b8.d
d=b8.e
g=d
h=e
c=f}else c=b6
if(i){s=A.t(r,q)
s.n(0,b7,"ellipse")
r=t.t
s.n(0,"first",A.c([c.a,c.b],r))
s.n(0,"second",A.c([h.a,h.b],r))
s.n(0,"third",A.c([g.a,g.b],r))
s.C(0,p)
return s}b=b8 instanceof A.af
a=b6
if(b){a0=b8.c
a1=b8.d
a=a1}else a0=b6
if(b){s=A.t(r,q)
s.n(0,b7,"path")
r=A.q(a0)
q=r.j("r<1,j<e>>")
r=A.n(new A.r(a0,r.j("j<e>(1)").a(A.qI()),q),q.j("p.E"))
s.n(0,"points",r)
s.n(0,"closed",a)
s.C(0,p)
return s}n=b8 instanceof A.as
m=b6
a2=b6
a=b6
if(n){l=b8.c
k=b8.d
a2=b8.e
a1=b8.f
a=a1
m=k
j=l}else j=b6
if(n){s=A.t(r,q)
s.n(0,b7,"wave")
r=t.t
s.n(0,"start",A.c([j.a,j.b],r))
s.n(0,"end",A.c([m.a,m.b],r))
s.n(0,"depth",a2)
s.n(0,"closed",a)
s.C(0,p)
return s}a3=b8 instanceof A.aL
a4=b6
a5=b6
a6=b6
a7=b6
if(a3){a8=b8.c
a9=b8.d
a5=b8.e
a6=b8.f
a7=b8.r
a4=a9}else a8=b6
if(a3){s=A.t(r,q)
s.n(0,b7,"text")
s.n(0,"origin",A.c([a8.a,a8.b],t.t))
s.n(0,"width",a4)
s.n(0,"fontSize",a5)
s.n(0,"align",a6.b)
s.n(0,"text",a7)
s.C(0,p)
return s}a3=b8 instanceof A.aK
b0=b6
a4=b6
b1=b6
b2=b6
b3=b6
if(a3){b4=b8.c
b0=b8.d
a9=b8.e
b1=b8.f
b2=b8.r
b3=b8.w
a4=a9}else b4=b6
if(a3){s=A.t(r,q)
s.n(0,b7,"raster")
s.n(0,"x",b4)
s.n(0,"y",b0)
s.n(0,"width",a4)
s.n(0,"height",b1)
s.n(0,"pixels",b2)
s.n(0,"transparent",b3)
s.C(0,p)
return s}s=b8 instanceof A.aJ
b5=s?b8.c:b6
if(s){s=A.t(r,q)
s.n(0,b7,"group")
r=A.q(b5)
q=r.j("r<1,a_<z,D?>>")
r=A.n(new A.r(b5,r.j("a_<z,D?>(1)").a(A.mk()),q),q.j("p.E"))
s.n(0,"figures",r)
s.C(0,p)
return s}},
qh(a){var s,r,q,p,o,n,m,l,k,j,i,h,g,f
try{p=B.q.eN(a)
if(!B.q.cG(p,"im4:"))A.k(B.ur)
o=A.pw(B.q.cH(p,4))
B.S.bz(o)
s=B.S.bz(o)
n=t.N
m=t.X
r=A.t(n,m)
J.cZ(r,"ok",!0)
l=s.a
k=l.e
j=A.O(k)
i=l.w
h=A.q(i)
g=h.j("r<1,a_<z,D?>>")
i=A.n(new A.r(i,h.j("a_<z,D?>(1)").a(A.mk()),g),g.j("p.E"))
J.cZ(r,"document",A.cD(["mode",l.a.b,"width",l.b,"height",l.c,"profile",k.a,"dynamic",j,"palette",l.d,"background",l.f,"figures",i],n,m))
J.cZ(r,"nonce",s.c)
if(s.d!=null)J.cZ(r,"targetName",s.d)
if(s.e!=null)J.cZ(r,"replyTimestamp",s.e)
r=B.H.aA(r,null)
return r}catch(f){q=A.aE(f)
return B.H.aA(A.cD(["ok",!1,"error",q instanceof A.aU?q.a:A.F(q)],t.N,t.K),null)}},
aZ(a){var s
t.j.a(a)
s=J.v(a)
return new A.h(B.f.a_(A.aw(s.l(a,0))),B.f.a_(A.aw(s.l(a,1))))},
m7(a){var s,r,q,p,o,n=null,m=a.l(0,"style")
if(m==null)m=B.wQ
t.f.a(m)
s=m.l(0,"fill")
s=s==null?n:B.f.a_(A.aw(s))
r=m.l(0,"stroke")
r=r==null?n:B.f.a_(A.aw(r))
m=m.l(0,"width")
m=m==null?n:B.f.a_(A.aw(m))
q=new A.aW(s,r,m==null?1:m)
p=!J.ah(a.l(0,"visible"),!1)
switch(a.l(0,"type")){case"dot":return new A.R(A.aZ(a.l(0,"point")),q,p)
case"line":return new A.ae(A.aZ(a.l(0,"start")),A.aZ(a.l(0,"end")),q,p)
case"rect":return new A.aA(A.aZ(a.l(0,"first")),A.aZ(a.l(0,"second")),A.aZ(a.l(0,"third")),q,p)
case"ellipse":return new A.ai(A.aZ(a.l(0,"first")),A.aZ(a.l(0,"second")),A.aZ(a.l(0,"third")),q,p)
case"path":m=t.i
s=J.c3(t.j.a(a.l(0,"points")),A.qJ(),m)
s=A.n(s,s.$ti.j("p.E"))
r=J.ah(a.l(0,"closed"),!0)
return new A.af(A.S(s,m),r,q,p)
case"wave":m=A.aZ(a.l(0,"start"))
s=A.aZ(a.l(0,"end"))
r=a.l(0,"depth")
r=r==null?n:B.f.a_(A.aw(r))
r.toString
return new A.as(m,s,r,J.ah(a.l(0,"closed"),!0),q,p)
case"text":m=A.aZ(a.l(0,"origin"))
s=a.l(0,"width")
s=s==null?n:B.f.a_(A.aw(s))
r=a.l(0,"fontSize")
r=r==null?n:B.f.a_(A.aw(r))
r.toString
o=a.l(0,"align")
return new A.aL(m,s,r,A.n4(B.c8,A.aP(o==null?"left":o),t.b8),A.aP(a.l(0,"text")),q,p)
case"group":m=J.c3(t.j.a(a.l(0,"figures")),new A.j8(),t.A)
m=A.n(m,m.$ti.j("p.E"))
return A.ez(m,n,p)
default:throw A.b(A.az("Unknown figure "+A.F(a.l(0,"type"))))}},
qj(a){var s,r,q,p,o,n,m,l,k=null,j=a.l(0,"width")
j=j==null?k:B.f.a_(A.aw(j))
j.toString
s=a.l(0,"height")
s=s==null?k:B.f.a_(A.aw(s))
s.toString
r=a.l(0,"profile")
r=r==null?k:B.f.a_(A.aw(r))
r.toString
if(!(r>=0&&r<16))return A.d(B.ae,r)
r=B.ae[r]
q=t.j
p=t.S
o=J.c3(q.a(a.l(0,"palette")),new A.j6(),p)
o=A.n(o,o.$ti.j("p.E"))
n=a.l(0,"background")
n=n==null?k:B.f.a_(A.aw(n))
m=a.l(0,"initialStroke")
m=m==null?k:B.f.a_(A.aw(m))
if(m==null)m=0
l=t.A
q=J.c3(q.a(a.l(0,"figures")),new A.j7(),l)
q=A.n(q,q.$ti.j("p.E"))
return new A.ey(B.O,j,s,A.S(o,p),r,n,new A.aW(k,m,1),A.S(q,l))},
m6(a,b){var s,r,q,p,o,n,m,l,k,j=null
try{p=A.qj(t.f.a(B.H.el(a,j)))
o=b==null?$.mC().ey(256):b
B.S.eb(p)
n=B.S.dm(p,0)
if(o<0||o>255)A.k(B.tr)
m=A.oo(j,j)
p=t.t
l=A.c([o],p)
B.a.C(l,n)
B.a.C(l,m)
s=new A.f8(new Uint8Array(A.aD(l)))
l=s.a
B.S.bz(l)
l=A.px(l)
r=A.c([20],p)
J.mL(r,s.a)
r=B.H.aA(A.cD(["ok",!0,"text","im4:"+l,"app",r],t.N,t.K),j)
return r}catch(k){q=A.aE(k)
return B.H.aA(A.cD(["ok",!1,"error",q instanceof A.aU?q.a:A.F(q)],t.N,t.K),j)}},
j8:function j8(){},
j6:function j6(){},
j7:function j7(){},
qy(){var s,r,q={}
q.decodeText=A.m0(new A.jf())
q.encode=A.m0(new A.jg())
s=new A.jh()
if(typeof s=="function")A.k(A.aR("Attempting to rewrap a JS function."))
r=function(a,b){return function(c,d){return a(b,c,d,arguments.length)}}(A.pF,s)
r[$.jk()]=s
q.encodeWithNonce=r
q.version=4
v.G.MCOImgV4=q},
jf:function jf(){},
jg:function jg(){},
jh:function jh(){},
eN(a,b,c){var s=a.BYTES_PER_ELEMENT
c=A.ce(b,c,B.b.T(a.byteLength,s))
return J.mM(B.b0.gef(a),a.byteOffset+b*s,(c-b)*s)},
mi(a){return v.mangledGlobalNames[a]},
m0(a){var s
if(typeof a=="function")throw A.b(A.aR("Attempting to rewrap a JS function."))
s=function(b,c){return function(d){return b(c,d,arguments.length)}}(A.pE,a)
s[$.jk()]=a
return s},
pE(a,b,c){t.Z.a(a)
if(A.u(c)>=1)return a.$1(b)
return a.$0()},
pF(a,b,c,d){t.Z.a(a)
A.u(d)
if(d>=2)return a.$2(b,c)
if(d===1)return a.$1(b)
return a.$0()}},B={}
var w=[A,J,B]
var $={}
A.jp.prototype={}
J.em.prototype={
H(a,b){return a===b},
gL(a){return A.dx(a)},
q(a){return"Instance of '"+A.eH(a)+"'"},
gac(a){return A.bD(A.k3(this))}}
J.eo.prototype={
q(a){return String(a)},
gL(a){return a?519018:218159},
gac(a){return A.bD(t.y)},
$iau:1,
$ix:1}
J.d7.prototype={
H(a,b){return null==b},
q(a){return"null"},
gL(a){return 0},
$iau:1}
J.d9.prototype={$iaT:1}
J.bE.prototype={
gL(a){return 0},
q(a){return String(a)}}
J.eG.prototype={}
J.ch.prototype={}
J.bp.prototype={
q(a){var s=a[$.ml()]
if(s==null)s=a[$.jk()]
if(s==null)return this.cI(a)
return"JavaScript function for "+J.e9(s)},
$ibn:1}
J.cB.prototype={
gL(a){return 0},
q(a){return String(a)}}
J.cC.prototype={
gL(a){return 0},
q(a){return String(a)}}
J.o.prototype={
k(a,b){A.q(a).c.a(b)
a.$flags&1&&A.b_(a,29)
a.push(b)},
aW(a,b){var s
a.$flags&1&&A.b_(a,"removeAt",1)
s=a.length
if(b>=s)throw A.b(A.lx(b,null))
return a.splice(b,1)[0]},
C(a,b){var s
A.q(a).j("m<1>").a(b)
a.$flags&1&&A.b_(a,"addAll",2)
if(Array.isArray(b)){this.cL(a,b)
return}for(s=J.ao(b);s.p();)a.push(s.gu())},
cL(a,b){var s,r
t.gn.a(b)
s=b.length
if(s===0)return
if(a===b)throw A.b(A.ab(a))
for(r=0;r<s;++r)a.push(b[r])},
bv(a){a.$flags&1&&A.b_(a,"clear","clear")
a.length=0},
Z(a,b){var s,r
A.q(a).j("~(1)").a(b)
s=a.length
for(r=0;r<s;++r){b.$1(a[r])
if(a.length!==s)throw A.b(A.ab(a))}},
aC(a,b,c){var s=A.q(a)
return new A.r(a,s.a1(c).j("1(2)").a(b),s.j("@<1>").a1(c).j("r<1,2>"))},
ad(a,b){var s,r=A.N(a.length,"",!1,t.N)
for(s=0;s<a.length;++s)this.n(r,s,A.F(a[s]))
return r.join(b)},
aX(a,b){return A.X(a,0,A.c0(b,"count",t.S),A.q(a).c)},
ak(a,b){return A.X(a,b,null,A.q(a).c)},
aD(a,b){var s,r,q
A.q(a).j("1(1,1)").a(b)
s=a.length
if(s===0)throw A.b(A.bo())
if(0>=s)return A.d(a,0)
r=a[0]
for(q=1;q<s;++q){r=b.$2(r,a[q])
if(s!==a.length)throw A.b(A.ab(a))}return r},
an(a,b,c,d){var s,r,q
d.a(b)
A.q(a).a1(d).j("1(1,2)").a(c)
s=a.length
for(r=b,q=0;q<s;++q){r=c.$2(r,a[q])
if(a.length!==s)throw A.b(A.ab(a))}return r},
W(a,b){if(!(b>=0&&b<a.length))return A.d(a,b)
return a[b]},
aF(a,b,c){if(b<0||b>a.length)throw A.b(A.at(b,0,a.length,"start",null))
if(c==null)c=a.length
else if(c<b||c>a.length)throw A.b(A.at(c,b,a.length,"end",null))
if(b===c)return A.c([],A.q(a))
return A.c(a.slice(b,c),A.q(a))},
gA(a){if(a.length>0)return a[0]
throw A.b(A.bo())},
gM(a){var s=a.length
if(s>0)return a[s-1]
throw A.b(A.bo())},
gcE(a){var s=a.length
if(s===1){if(0>=s)return A.d(a,0)
return a[0]}if(s===0)throw A.b(A.bo())
throw A.b(A.n5())},
aP(a,b){var s,r
A.q(a).j("x(1)").a(b)
s=a.length
for(r=0;r<s;++r){if(b.$1(a[r]))return!0
if(a.length!==s)throw A.b(A.ab(a))}return!1},
ct(a,b){var s,r
A.q(a).j("x(1)").a(b)
s=a.length
for(r=0;r<s;++r){if(!b.$1(a[r]))return!1
if(a.length!==s)throw A.b(A.ab(a))}return!0},
J(a,b){var s,r,q,p,o,n=A.q(a)
n.j("e(1,1)?").a(b)
a.$flags&2&&A.b_(a,"sort")
s=a.length
if(s<2)return
if(b==null)b=J.pQ()
if(s===2){r=a[0]
q=a[1]
n=b.$2(r,q)
if(typeof n!=="number")return n.bI()
if(n>0){a[0]=q
a[1]=r}return}p=0
if(n.c.b(null))for(o=0;o<a.length;++o)if(a[o]===void 0){a[o]=null;++p}a.sort(A.qd(b,2))
if(p>0)this.dY(a,p)},
cF(a){return this.J(a,null)},
dY(a,b){var s,r=a.length
for(;s=r-1,r>0;r=s)if(a[s]===null){a[s]=void 0;--b
if(b===0)break}},
aS(a,b){var s,r=a.length
if(0>=r)return-1
for(s=0;s<r;++s){if(!(s<a.length))return A.d(a,s)
if(J.ah(a[s],b))return s}return-1},
V(a,b){var s
for(s=0;s<a.length;++s)if(J.ah(a[s],b))return!0
return!1},
gK(a){return a.length===0},
gcu(a){return a.length!==0},
q(a){return A.jm(a,"[","]")},
gD(a){return new J.c4(a,a.length,A.q(a).j("c4<1>"))},
gL(a){return A.dx(a)},
gm(a){return a.length},
l(a,b){if(!(b>=0&&b<a.length))throw A.b(A.j4(a,b))
return a[b]},
n(a,b,c){A.q(a).c.a(c)
a.$flags&2&&A.b_(a)
if(!(b>=0&&b<a.length))throw A.b(A.j4(a,b))
a[b]=c},
$iG:1,
$im:1,
$ij:1}
J.en.prototype={
eO(a){var s,r,q
if(!Array.isArray(a))return null
s=a.$flags|0
if((s&4)!==0)r="const, "
else if((s&2)!==0)r="unmodifiable, "
else r=(s&1)!==0?"fixed, ":""
q="Instance of '"+A.eH(a)+"'"
if(r==="")return q
return q+" ("+r+"length: "+a.length+")"}}
J.f9.prototype={}
J.c4.prototype={
gu(){var s=this.d
return s==null?this.$ti.c.a(s):s},
p(){var s,r=this,q=r.a,p=q.length
if(r.b!==p){q=A.l(q)
throw A.b(q)}s=r.c
if(s>=p){r.d=null
return!1}r.d=q[s]
r.c=s+1
return!0},
$iV:1}
J.cA.prototype={
B(a,b){var s
A.aw(b)
if(a<b)return-1
else if(a>b)return 1
else if(a===b){if(a===0){s=this.gbC(b)
if(this.gbC(a)===s)return 0
if(this.gbC(a))return-1
return 1}return 0}else if(isNaN(a)){if(isNaN(b))return 0
return 1}else return-1},
gbC(a){return a===0?1/a<0:a<0},
a_(a){var s
if(a>=-2147483648&&a<=2147483647)return a|0
if(isFinite(a)){s=a<0?Math.ceil(a):Math.floor(a)
return s+0}throw A.b(A.aN(""+a+".toInt()"))},
bF(a){if(a>0){if(a!==1/0)return Math.round(a)}else if(a>-1/0)return 0-Math.round(0-a)
throw A.b(A.aN(""+a+".round()"))},
eL(a,b){var s,r,q,p,o
if(b<2||b>36)throw A.b(A.at(b,2,36,"radix",null))
s=a.toString(b)
r=s.length
q=r-1
if(!(q>=0))return A.d(s,q)
if(s.charCodeAt(q)!==41)return s
p=/^([\da-z]+)(?:\.([\da-z]+))?\(e\+(\d+)\)$/.exec(s)
if(p==null)A.k(A.aN("Unexpected toString result: "+s))
r=p.length
if(1>=r)return A.d(p,1)
s=p[1]
if(3>=r)return A.d(p,3)
o=+p[3]
r=p[2]
if(r!=null){s+=r
o-=r.length}return s+B.q.b1("0",o)},
q(a){if(a===0&&1/a<0)return"-0.0"
else return""+a},
gL(a){var s,r,q,p,o=a|0
if(a===o)return o&536870911
s=Math.abs(a)
r=Math.log(s)/0.6931471805599453|0
q=Math.pow(2,r)
p=s<1?s/q:q/s
return((p*9007199254740992|0)+(p*3542243181176521|0))*599197+r*1259&536870911},
a0(a,b){var s=a%b
if(s===0)return 0
if(s>0)return s
if(b<0)return s-b
else return s+b},
T(a,b){if((a|0)===a)if(b>=1||b<-1)return a/b|0
return this.cj(a,b)},
t(a,b){return(a|0)===a?a/b|0:this.cj(a,b)},
cj(a,b){var s=a/b
if(s>=-2147483648&&s<=2147483647)return s|0
if(s>0){if(s!==1/0)return Math.floor(s)}else if(s>-1/0)return Math.ceil(s)
throw A.b(A.aN("Result of truncating division is "+A.F(s)+": "+A.F(a)+" ~/ "+A.F(b)))},
P(a,b){if(b<0)throw A.b(A.cr(b))
return b>31?0:a<<b>>>0},
F(a,b){return b>31?0:a<<b>>>0},
ai(a,b){var s
if(b<0)throw A.b(A.cr(b))
if(a>0)s=this.aw(a,b)
else{s=b>31?31:b
s=a>>s>>>0}return s},
I(a,b){var s
if(a>0)s=this.aw(a,b)
else{s=b>31?31:b
s=a>>s>>>0}return s},
bn(a,b){if(0>b)throw A.b(A.cr(b))
return this.aw(a,b)},
aw(a,b){return b>31?0:a>>>b},
gac(a){return A.bD(t.o)},
$ib0:1,
$ic1:1,
$ian:1}
J.cz.prototype={
gv(a){var s,r=a<0?-a-1:a,q=r
for(s=32;q>=4294967296;){q=this.t(q,4294967296)
s+=32}return s-Math.clz32(q)},
gac(a){return A.bD(t.S)},
$iau:1,
$ie:1}
J.d8.prototype={
gac(a){return A.bD(t.h)},
$iau:1}
J.c8.prototype={
cG(a,b){var s=b.length
if(s>a.length)return!1
return b===a.substring(0,s)},
aq(a,b,c){return a.substring(b,A.ce(b,c,a.length))},
cH(a,b){return this.aq(a,b,null)},
eM(a){return a.toUpperCase()},
eN(a){var s=a.trimStart(),r=s.length
if(r===0)return s
if(0>=r)return A.d(s,0)
if(s.charCodeAt(0)!==133)return s
return s.substring(J.n9(s,1))},
b1(a,b){var s,r
if(0>=b)return""
if(b===1||a.length===0)return a
if(b!==b>>>0)throw A.b(B.dc)
for(s=a,r="";;){if((b&1)===1)r=s+r
b=b>>>1
if(b===0)break
s+=s}return r},
eC(a,b,c){var s=b-a.length
if(s<=0)return a
return this.b1(c,s)+a},
B(a,b){var s
A.aP(b)
if(a===b)s=0
else s=a<b?-1:1
return s},
q(a){return a},
gL(a){var s,r,q
for(s=a.length,r=0,q=0;q<s;++q){r=r+a.charCodeAt(q)&536870911
r=r+((r&524287)<<10)&536870911
r^=r>>6}r=r+((r&67108863)<<3)&536870911
r^=r>>11
return r+((r&16383)<<15)&536870911},
gac(a){return A.bD(t.N)},
gm(a){return a.length},
$iau:1,
$ib0:1,
$ils:1,
$iz:1}
A.c9.prototype={
q(a){return"LateInitializationError: "+this.a}}
A.d_.prototype={
gm(a){return this.a.length},
l(a,b){var s=this.a
if(!(b>=0&&b<s.length))return A.d(s,b)
return s.charCodeAt(b)}}
A.it.prototype={}
A.G.prototype={}
A.p.prototype={
gD(a){var s=this
return new A.P(s,s.gm(s),A.w(s).j("P<p.E>"))},
gK(a){return this.gm(this)===0},
aP(a,b){var s,r,q=this
A.w(q).j("x(p.E)").a(b)
s=q.gm(q)
for(r=0;r<s;++r){if(b.$1(q.W(0,r)))return!0
if(s!==q.gm(q))throw A.b(A.ab(q))}return!1},
ad(a,b){var s,r,q,p=this,o=p.gm(p)
if(b.length!==0){if(o===0)return""
s=A.F(p.W(0,0))
if(o!==p.gm(p))throw A.b(A.ab(p))
for(r=s,q=1;q<o;++q){r=r+b+A.F(p.W(0,q))
if(o!==p.gm(p))throw A.b(A.ab(p))}return r.charCodeAt(0)==0?r:r}else{for(q=0,r="";q<o;++q){r+=A.F(p.W(0,q))
if(o!==p.gm(p))throw A.b(A.ab(p))}return r.charCodeAt(0)==0?r:r}},
ak(a,b){return A.X(this,b,null,A.w(this).j("p.E"))},
aX(a,b){return A.X(this,0,A.c0(b,"count",t.S),A.w(this).j("p.E"))},
cz(a){var s,r=this,q=A.js(A.w(r).j("p.E"))
for(s=0;s<r.gm(r);++s)q.k(0,r.W(0,s))
return q}}
A.bi.prototype={
b2(a,b,c,d){var s,r=this.b
A.bu(r,"start")
s=this.c
if(s!=null){A.bu(s,"end")
if(r>s)throw A.b(A.at(r,0,s,"start",null))}},
gdz(){var s=J.J(this.a),r=this.c
if(r==null||r>s)return s
return r},
ge3(){var s=J.J(this.a),r=this.b
if(r>s)return s
return r},
gm(a){var s,r=J.J(this.a),q=this.b
if(q>=r)return 0
s=this.c
if(s==null||s>=r)return r-q
return s-q},
W(a,b){var s=this,r=s.ge3()+b
if(b<0||r>=s.gdz())throw A.b(A.jl(b,s.gm(0),s,"index"))
return J.kf(s.a,r)},
ak(a,b){var s,r,q=this
A.bu(b,"count")
s=q.b+b
r=q.c
if(r!=null&&s>=r)return new A.d4(q.$ti.j("d4<1>"))
return A.X(q.a,s,r,q.$ti.c)},
aX(a,b){var s,r,q,p=this
A.bu(b,"count")
s=p.c
r=p.b
q=r+b
if(s==null)return A.X(p.a,r,q,p.$ti.c)
else{if(s<q)return p
return A.X(p.a,r,q,p.$ti.c)}},
bG(a,b){var s,r,q,p=this,o=p.b,n=p.a,m=J.v(n),l=m.gm(n),k=p.c
if(k!=null&&k<l)l=k
s=l-o
if(s<=0){n=p.$ti.c
return b?J.jo(0,n):J.kr(0,n)}r=A.N(s,m.W(n,o),b,p.$ti.c)
for(q=1;q<s;++q){B.a.n(r,q,m.W(n,o+q))
if(m.gm(n)<l)throw A.b(A.ab(p))}return r},
aY(a){return this.bG(0,!0)}}
A.P.prototype={
gu(){var s=this.d
return s==null?this.$ti.c.a(s):s},
p(){var s,r=this,q=r.a,p=J.v(q),o=p.gm(q)
if(r.b!==o)throw A.b(A.ab(q))
s=r.c
if(s>=o){r.d=null
return!1}r.d=p.W(q,s);++r.c
return!0},
$iV:1}
A.r.prototype={
gm(a){return J.J(this.a)},
W(a,b){return this.b.$1(J.kf(this.a,b))}}
A.a3.prototype={
gD(a){return new A.bx(J.ao(this.a),this.b,this.$ti.j("bx<1>"))}}
A.bx.prototype={
p(){var s,r
for(s=this.a,r=this.b;s.p();)if(r.$1(s.gu()))return!0
return!1},
gu(){return this.a.gu()},
$iV:1}
A.cf.prototype={
gD(a){var s=this.a
return new A.cg(s.gD(s),this.b,A.w(this).j("cg<1>"))}}
A.d3.prototype={
gm(a){var s=this.a,r=s.gm(s)-this.b
if(r>=0)return r
return 0},
$iG:1}
A.cg.prototype={
p(){var s,r
for(s=this.a,r=0;r<this.b;++r)s.p()
this.b=0
return s.p()},
gu(){return this.a.gu()},
$iV:1}
A.d4.prototype={
gD(a){return B.d5},
gm(a){return 0}}
A.d5.prototype={
p(){return!1},
gu(){throw A.b(A.bo())},
$iV:1}
A.by.prototype={
gD(a){return new A.dE(J.ao(this.a),this.$ti.j("dE<1>"))}}
A.dE.prototype={
p(){var s,r
for(s=this.a,r=this.$ti.c;s.p();)if(r.b(s.gu()))return!0
return!1},
gu(){return this.$ti.c.a(this.a.gu())},
$iV:1}
A.c7.prototype={
sm(a,b){throw A.b(A.aN("Cannot change the length of a fixed-length list"))},
k(a,b){A.ay(a).j("c7.E").a(b)
throw A.b(A.aN("Cannot add to a fixed-length list"))},
aW(a,b){throw A.b(A.aN("Cannot remove from a fixed-length list"))}}
A.bR.prototype={
n(a,b,c){A.w(this).j("bR.E").a(c)
throw A.b(A.aN("Cannot modify an unmodifiable list"))},
sm(a,b){throw A.b(A.aN("Cannot change the length of an unmodifiable list"))},
k(a,b){A.w(this).j("bR.E").a(b)
throw A.b(A.aN("Cannot add to an unmodifiable list"))},
aW(a,b){throw A.b(A.aN("Cannot remove from an unmodifiable list"))}}
A.cN.prototype={}
A.bT.prototype={$r:"+(1,2)",$s:1}
A.bz.prototype={$r:"+bitCost,descriptor(1,2)",$s:2}
A.ba.prototype={
gm(a){return this.b},
$r:"+descriptor,length(1,2)",
$s:3}
A.dM.prototype={$r:"+figures,writer(1,2)",$s:4}
A.dN.prototype={$r:"+foregroundColors,segments(1,2)",$s:5}
A.dO.prototype={$r:"+height,width(1,2)",$s:6}
A.dP.prototype={$r:"+magnitude,negative(1,2)",$s:7}
A.bA.prototype={$r:"+max,min(1,2)",$s:8}
A.B.prototype={$r:"+(1,2,3)",$s:9}
A.cP.prototype={$r:"+first,second,swapped(1,2,3)",$s:10}
A.dQ.prototype={$r:"+(1,2,3,4)",$s:11}
A.am.prototype={$r:"+commonBlockHeader,deltaGeometry,hybridCommonHeader,sharedLocalPalette(1,2,3,4)",$s:12}
A.dR.prototype={$r:"+height,width,x,y(1,2,3,4)",$s:13}
A.dS.prototype={$r:"+(1,2,3,4,5)",$s:14}
A.dT.prototype={$r:"+byteLength,commonBlockHeader,compactGeometry,deltaGeometry,hybridCommonHeader,sharedLocalPalette(1,2,3,4,5,6)",$s:15}
A.dU.prototype={$r:"+(1,2,3,4,5,6,7)",$s:16}
A.d0.prototype={}
A.cw.prototype={
gK(a){return this.gm(this)===0},
q(a){return A.iq(this)},
n(a,b,c){var s=A.w(this)
s.c.a(b)
s.y[1].a(c)
A.n0()},
gbA(){return new A.bU(this.ep(),A.w(this).j("bU<b6<1,2>>"))},
ep(){var s=this
return function(){var r=0,q=1,p=[],o,n,m,l,k
return function $async$gbA(a,b,c){if(b===1){p.push(c)
r=q}for(;;)switch(r){case 0:o=s.ga6(),o=o.gD(o),n=A.w(s),m=n.y[1],n=n.j("b6<1,2>")
case 2:if(!o.p()){r=3
break}l=o.gu()
k=s.l(0,l)
r=4
return a.b=new A.b6(l,k==null?m.a(k):k,n),1
case 4:r=2
break
case 3:return 0
case 1:return a.c=p.at(-1),3}}}},
$ia_:1}
A.c5.prototype={
gm(a){return this.b.length},
gc4(){var s=this.$keys
if(s==null){s=Object.keys(this.a)
this.$keys=s}return s},
a5(a){if(typeof a!="string")return!1
if("__proto__"===a)return!1
return this.a.hasOwnProperty(a)},
l(a,b){if(!this.a5(b))return null
return this.b[this.a[b]]},
Z(a,b){var s,r,q,p
this.$ti.j("~(1,2)").a(b)
s=this.gc4()
r=this.b
for(q=s.length,p=0;p<q;++p)b.$2(s[p],r[p])},
ga6(){return new A.ci(this.gc4(),this.$ti.j("ci<1>"))},
gb_(){return new A.ci(this.b,this.$ti.j("ci<2>"))}}
A.ci.prototype={
gm(a){return this.a.length},
gD(a){var s=this.a
return new A.cj(s,s.length,this.$ti.j("cj<1>"))}}
A.cj.prototype={
gu(){var s=this.d
return s==null?this.$ti.c.a(s):s},
p(){var s=this,r=s.c
if(r>=s.b){s.d=null
return!1}s.d=s.a[r]
s.c=r+1
return!0},
$iV:1}
A.b2.prototype={
au(){var s=this,r=s.$map
if(r==null){r=new A.da(s.$ti.j("da<1,2>"))
A.m8(s.a,r)
s.$map=r}return r},
l(a,b){return this.au().l(0,b)},
Z(a,b){this.$ti.j("~(1,2)").a(b)
this.au().Z(0,b)},
ga6(){var s=this.au()
return new A.Y(s,A.w(s).j("Y<1>"))},
gb_(){var s=this.au()
return new A.b4(s,A.w(s).j("b4<2>"))},
gm(a){return this.au().a}}
A.d1.prototype={
k(a,b){A.w(this).c.a(b)
A.n1()}}
A.d2.prototype={
gm(a){return this.b},
gD(a){var s,r=this,q=r.$keys
if(q==null){q=Object.keys(r.a)
r.$keys=q}s=q
return new A.cj(s,s.length,r.$ti.j("cj<1>"))},
V(a,b){return!1}}
A.el.prototype={
H(a,b){if(b==null)return!1
return b instanceof A.cx&&this.a.H(0,b.a)&&A.k7(this)===A.k7(b)},
gL(a){return A.cd(this.a,A.k7(this),B.e,B.e,B.e,B.e)},
q(a){var s=B.a.ad([A.bD(this.$ti.c)],", ")
return this.a.q(0)+" with "+("<"+s+">")}}
A.cx.prototype={
$2(a,b){return this.a.$1$2(a,b,this.$ti.y[0])},
$S(){return A.qv(A.j3(this.a),this.$ti)}}
A.dy.prototype={}
A.iu.prototype={
ab(a){var s,r,q=this,p=new RegExp(q.a).exec(a)
if(p==null)return null
s=Object.create(null)
r=q.b
if(r!==-1)s.arguments=p[r+1]
r=q.c
if(r!==-1)s.argumentsExpr=p[r+1]
r=q.d
if(r!==-1)s.expr=p[r+1]
r=q.e
if(r!==-1)s.method=p[r+1]
r=q.f
if(r!==-1)s.receiver=p[r+1]
return s}}
A.dw.prototype={
q(a){return"Null check operator used on a null value"}}
A.eq.prototype={
q(a){var s,r=this,q="NoSuchMethodError: method not found: '",p=r.b
if(p==null)return"NoSuchMethodError: "+r.a
s=r.c
if(s==null)return q+p+"' ("+r.a+")"
return q+p+"' on '"+s+"' ("+r.a+")"}}
A.eP.prototype={
q(a){var s=this.a
return s.length===0?"Error":"Error: "+s}}
A.is.prototype={
q(a){return"Throw of null ('"+(this.a===null?"null":"undefined")+"' from JavaScript)"}}
A.ap.prototype={
q(a){var s=this.constructor,r=s==null?null:s.name
return"Closure '"+A.mj(r==null?"unknown":r)+"'"},
$ibn:1,
geV(){return this},
$C:"$1",
$R:1,
$D:null}
A.ed.prototype={$C:"$0",$R:0}
A.ee.prototype={$C:"$2",$R:2}
A.eM.prototype={}
A.eL.prototype={
q(a){var s=this.$static_name
if(s==null)return"Closure of unknown static method"
return"Closure '"+A.mj(s)+"'"}}
A.cu.prototype={
H(a,b){if(b==null)return!1
if(this===b)return!0
if(!(b instanceof A.cu))return!1
return this.$_target===b.$_target&&this.a===b.a},
gL(a){return(A.kc(this.a)^A.dx(this.$_target))>>>0},
q(a){return"Closure '"+this.$_name+"' of "+("Instance of '"+A.eH(this.a)+"'")}}
A.eJ.prototype={
q(a){return"RuntimeError: "+this.a}}
A.b3.prototype={
gm(a){return this.a},
gK(a){return this.a===0},
ga6(){return new A.Y(this,A.w(this).j("Y<1>"))},
gb_(){return new A.b4(this,A.w(this).j("b4<2>"))},
a5(a){var s,r
if(typeof a=="string"){s=this.b
if(s==null)return!1
return s[a]!=null}else if(typeof a=="number"&&(a&0x3fffffff)===a){r=this.c
if(r==null)return!1
return r[a]!=null}else return this.er(a)},
er(a){var s=this.d
if(s==null)return!1
return this.aB(this.c2(s,a),a)>=0},
C(a,b){A.w(this).j("a_<1,2>").a(b).Z(0,new A.fa(this))},
l(a,b){var s,r,q,p,o=null
if(typeof b=="string"){s=this.b
if(s==null)return o
r=s[b]
q=r==null?o:r.b
return q}else if(typeof b=="number"&&(b&0x3fffffff)===b){p=this.c
if(p==null)return o
r=p[b]
q=r==null?o:r.b
return q}else return this.es(b)},
es(a){var s,r,q=this.d
if(q==null)return null
s=this.c2(q,a)
r=this.aB(s,a)
if(r<0)return null
return s[r].b},
n(a,b,c){var s,r,q=this,p=A.w(q)
p.c.a(b)
p.y[1].a(c)
if(typeof b=="string"){s=q.b
q.bJ(s==null?q.b=q.bh():s,b,c)}else if(typeof b=="number"&&(b&0x3fffffff)===b){r=q.c
q.bJ(r==null?q.c=q.bh():r,b,c)}else q.ev(b,c)},
ev(a,b){var s,r,q,p,o=this,n=A.w(o)
n.c.a(a)
n.y[1].a(b)
s=o.d
if(s==null)s=o.d=o.bh()
r=o.aT(a)
q=s[r]
if(q==null)s[r]=[o.bi(a,b)]
else{p=o.aB(q,a)
if(p>=0)q[p].b=b
else q.push(o.bi(a,b))}},
a7(a,b){var s,r,q=this,p=A.w(q)
p.c.a(a)
p.j("2()").a(b)
if(q.a5(a)){s=q.l(0,a)
return s==null?p.y[1].a(s):s}r=b.$0()
q.n(0,a,r)
return r},
ap(a,b){var s
if(typeof b=="string")return this.dX(this.b,b)
else{s=this.eu(b)
return s}},
eu(a){var s,r,q,p,o=this,n=o.d
if(n==null)return null
s=o.aT(a)
r=n[s]
q=o.aB(r,a)
if(q<0)return null
p=r.splice(q,1)[0]
o.cn(p)
if(r.length===0)delete n[s]
return p.b},
Z(a,b){var s,r,q=this
A.w(q).j("~(1,2)").a(b)
s=q.e
r=q.r
while(s!=null){b.$2(s.a,s.b)
if(r!==q.r)throw A.b(A.ab(q))
s=s.c}},
bJ(a,b,c){var s,r=A.w(this)
r.c.a(b)
r.y[1].a(c)
s=a[b]
if(s==null)a[b]=this.bi(b,c)
else s.b=c},
dX(a,b){var s
if(a==null)return null
s=a[b]
if(s==null)return null
this.cn(s)
delete a[b]
return s.b},
c8(){this.r=this.r+1&1073741823},
bi(a,b){var s=this,r=A.w(s),q=new A.fd(r.c.a(a),r.y[1].a(b))
if(s.e==null)s.e=s.f=q
else{r=s.f
r.toString
q.d=r
s.f=r.c=q}++s.a
s.c8()
return q},
cn(a){var s=this,r=a.d,q=a.c
if(r==null)s.e=q
else r.c=q
if(q==null)s.f=r
else q.d=r;--s.a
s.c8()},
aT(a){return J.U(a)&1073741823},
c2(a,b){return a[this.aT(b)]},
aB(a,b){var s,r
if(a==null)return-1
s=a.length
for(r=0;r<s;++r)if(J.ah(a[r].a,b))return r
return-1},
q(a){return A.iq(this)},
bh(){var s=Object.create(null)
s["<non-identifier-key>"]=s
delete s["<non-identifier-key>"]
return s},
$ijr:1}
A.fa.prototype={
$2(a,b){var s=this.a,r=A.w(s)
s.n(0,r.c.a(a),r.y[1].a(b))},
$S(){return A.w(this.a).j("~(1,2)")}}
A.fd.prototype={}
A.Y.prototype={
gm(a){return this.a.a},
gK(a){return this.a.a===0},
gD(a){var s=this.a
return new A.de(s,s.r,s.e,this.$ti.j("de<1>"))}}
A.de.prototype={
gu(){return this.d},
p(){var s,r=this,q=r.a
if(r.b!==q.r)throw A.b(A.ab(q))
s=r.c
if(s==null){r.d=null
return!1}else{r.d=s.a
r.c=s.c
return!0}},
$iV:1}
A.b4.prototype={
gm(a){return this.a.a},
gD(a){var s=this.a
return new A.df(s,s.r,s.e,this.$ti.j("df<1>"))}}
A.df.prototype={
gu(){return this.d},
p(){var s,r=this,q=r.a
if(r.b!==q.r)throw A.b(A.ab(q))
s=r.c
if(s==null){r.d=null
return!1}else{r.d=s.b
r.c=s.c
return!0}},
$iV:1}
A.dc.prototype={
gm(a){return this.a.a},
gD(a){var s=this.a
return new A.dd(s,s.r,s.e,this.$ti.j("dd<1,2>"))}}
A.dd.prototype={
gu(){var s=this.d
s.toString
return s},
p(){var s,r=this,q=r.a
if(r.b!==q.r)throw A.b(A.ab(q))
s=r.c
if(s==null){r.d=null
return!1}else{r.d=new A.b6(s.a,s.b,r.$ti.j("b6<1,2>"))
r.c=s.c
return!0}},
$iV:1}
A.da.prototype={
aT(a){return A.qc(a)&1073741823},
aB(a,b){var s,r
if(a==null)return-1
s=a.length
for(r=0;r<s;++r)if(J.ah(a[r].a,b))return r
return-1}}
A.jb.prototype={
$1(a){return this.a(a)},
$S:15}
A.jc.prototype={
$2(a,b){return this.a(a,b)},
$S:25}
A.jd.prototype={
$1(a){return this.a(A.aP(a))},
$S:37}
A.T.prototype={
q(a){return this.cl(!1)},
cl(a){var s,r,q,p,o,n=this.dB(),m=this.aI(),l=(a?"Record ":"")+"("
for(s=n.length,r="",q=0;q<s;++q,r=", "){l+=r
p=n[q]
if(typeof p=="string")l=l+p+": "
if(!(q<m.length))return A.d(m,q)
o=m[q]
l=a?l+A.lv(o):l+A.F(o)}l+=")"
return l.charCodeAt(0)==0?l:l},
dB(){var s,r=this.$s
while($.iI.length<=r)B.a.k($.iI,null)
s=$.iI[r]
if(s==null){s=this.d4()
B.a.n($.iI,r,s)}return s},
d4(){var s,r,q,p=this.$r,o=p.indexOf("("),n=p.substring(1,o),m=p.substring(o),l=m==="()"?0:m.replace(/[^,]/g,"").length+1,k=t.K,j=J.cy(l,k)
for(s=0;s<l;++s)j[s]=s
if(n!==""){r=n.split(",")
s=r.length
for(q=l;s>0;){--q;--s
B.a.n(j,q,r[s])}}return A.S(j,k)}}
A.aO.prototype={
aI(){return[this.a,this.b]},
H(a,b){if(b==null)return!1
return b instanceof A.aO&&this.$s===b.$s&&J.ah(this.a,b.a)&&J.ah(this.b,b.b)},
gL(a){return A.cd(this.$s,this.a,this.b,B.e,B.e,B.e)}}
A.cm.prototype={
aI(){return[this.a,this.b,this.c]},
H(a,b){var s=this
if(b==null)return!1
return b instanceof A.cm&&s.$s===b.$s&&J.ah(s.a,b.a)&&J.ah(s.b,b.b)&&J.ah(s.c,b.c)},
gL(a){var s=this
return A.cd(s.$s,s.a,s.b,s.c,B.e,B.e)}}
A.b9.prototype={
aI(){return this.a},
H(a,b){if(b==null)return!1
return b instanceof A.b9&&this.$s===b.$s&&A.pi(this.a,b.a)},
gL(a){return A.cd(this.$s,A.oQ(this.a),B.e,B.e,B.e,B.e)}}
A.iy.prototype={
E(){var s=this.b
if(s===this)throw A.b(new A.c9("Local '' has not been initialized."))
return s},
sG(a){if(this.b!==this)throw A.b(new A.c9("Local '' has already been initialized."))
this.b=a}}
A.cb.prototype={
gac(a){return B.xJ},
cr(a,b,c){return c==null?new Uint8Array(a,b):new Uint8Array(a,b,c)},
$iau:1,
$icb:1}
A.du.prototype={
gef(a){if(((a.$flags|0)&2)!==0)return new A.iK(a.buffer)
else return a.buffer},
dI(a,b,c,d){var s=A.at(b,0,c,d,null)
throw A.b(s)},
bT(a,b,c,d){if(b>>>0!==b||b>c)this.dI(a,b,c,d)}}
A.iK.prototype={
cr(a,b,c){var s=A.oP(this.a,b,c)
s.$flags=3
return s}}
A.eE.prototype={
gac(a){return B.xK},
$iau:1}
A.bN.prototype={
gm(a){return a.length},
$iep:1}
A.dt.prototype={
n(a,b,c){A.u(c)
a.$flags&2&&A.b_(a)
A.lX(b,a,a.length)
a[b]=c},
cD(a,b,c,d){var s,r,q,p
t.l.a(d)
a.$flags&2&&A.b_(a,5)
s=a.length
this.bT(a,b,s,"start")
this.bT(a,c,s,"end")
if(b>c)A.k(A.at(b,0,c,null,null))
r=c-b
q=d.length
if(q<r)A.k(A.jW("Not enough elements"))
p=q!==r?d.subarray(0,r):d
a.set(p,b)
return},
$iG:1,
$im:1,
$ij:1}
A.cc.prototype={
gac(a){return B.xM},
gm(a){return a.length},
l(a,b){A.lX(b,a,a.length)
return a[b]},
aF(a,b,c){return new Uint8Array(a.subarray(b,A.pG(b,c,a.length)))},
$iau:1,
$icc:1,
$ijY:1}
A.dK.prototype={}
A.dL.prototype={}
A.b7.prototype={
j(a){return A.e_(v.typeUniverse,this,a)},
a1(a){return A.lL(v.typeUniverse,this,a)}}
A.eV.prototype={}
A.eZ.prototype={
q(a){return A.ax(this.a,null)}}
A.eU.prototype={
q(a){return this.a}}
A.cQ.prototype={}
A.bB.prototype={
gu(){var s=this.b
return s==null?this.$ti.c.a(s):s},
dZ(a,b){var s,r,q
a=A.u(a)
b=b
s=this.a
for(;;)try{r=s(this,a,b)
return r}catch(q){b=q
a=1}},
p(){var s,r,q,p,o=this,n=null,m=0
for(;;){s=o.d
if(s!=null)try{if(s.p()){o.b=s.gu()
return!0}else o.d=null}catch(r){n=r
m=1
o.d=null}q=o.dZ(m,n)
if(1===q)return!0
if(0===q){o.b=null
p=o.e
if(p==null||p.length===0){o.a=A.lF
return!1}if(0>=p.length)return A.d(p,-1)
o.a=p.pop()
m=0
n=null
continue}if(2===q){m=0
n=null
continue}if(3===q){n=o.c
o.c=null
p=o.e
if(p==null||p.length===0){o.b=null
o.a=A.lF
throw n
return!1}if(0>=p.length)return A.d(p,-1)
o.a=p.pop()
m=1
continue}throw A.b(A.jW("sync*"))}return!1},
eW(a){var s,r,q=this
if(a instanceof A.bU){s=a.a()
r=q.e
if(r==null)r=q.e=[]
B.a.k(r,q.a)
q.a=s
return 2}else{q.d=J.ao(a)
return 2}},
$iV:1}
A.bU.prototype={
gD(a){return new A.bB(this.a(),this.$ti.j("bB<1>"))}}
A.ck.prototype={
gD(a){var s=this,r=new A.dH(s,s.r,A.w(s).j("dH<1>"))
r.c=s.e
return r},
gm(a){return this.a},
V(a,b){var s
if((b&1073741823)===b){s=this.c
if(s==null)return!1
return t.g.a(s[b])!=null}else return this.d5(b)},
d5(a){var s=this.d
if(s==null)return!1
return this.be(s[this.b7(a)],a)>=0},
k(a,b){var s,r,q=this
A.w(q).c.a(b)
if(typeof b=="string"&&b!=="__proto__"){s=q.b
return q.bU(s==null?q.b=A.jZ():s,b)}else if(typeof b=="number"&&(b&1073741823)===b){r=q.c
return q.bU(r==null?q.c=A.jZ():r,b)}else return q.cK(b)},
cK(a){var s,r,q,p=this
A.w(p).c.a(a)
s=p.d
if(s==null)s=p.d=A.jZ()
r=p.b7(a)
q=s[r]
if(q==null)s[r]=[p.b6(a)]
else{if(p.be(q,a)>=0)return!1
q.push(p.b6(a))}return!0},
ap(a,b){if((b&1073741823)===b)return this.d3(this.c,b)
else return this.dW(b)},
dW(a){var s,r,q,p,o=this,n=o.d
if(n==null)return!1
s=o.b7(a)
r=n[s]
q=o.be(r,a)
if(q<0)return!1
p=r.splice(q,1)[0]
if(0===r.length)delete n[s]
o.bW(p)
return!0},
bU(a,b){A.w(this).c.a(b)
if(t.g.a(a[b])!=null)return!1
a[b]=this.b6(b)
return!0},
d3(a,b){var s
if(a==null)return!1
s=t.g.a(a[b])
if(s==null)return!1
this.bW(s)
delete a[b]
return!0},
bV(){this.r=this.r+1&1073741823},
b6(a){var s,r=this,q=new A.eY(A.w(r).c.a(a))
if(r.e==null)r.e=r.f=q
else{s=r.f
s.toString
q.c=s
r.f=s.b=q}++r.a
r.bV()
return q},
bW(a){var s=this,r=a.c,q=a.b
if(r==null)s.e=q
else r.b=q
if(q==null)s.f=r
else q.c=r;--s.a
s.bV()},
b7(a){return J.U(a)&1073741823},
be(a,b){var s,r
if(a==null)return-1
s=a.length
for(r=0;r<s;++r)if(J.ah(a[r].a,b))return r
return-1}}
A.eY.prototype={}
A.dH.prototype={
gu(){var s=this.d
return s==null?this.$ti.c.a(s):s},
p(){var s=this,r=s.c,q=s.a
if(s.b!==q.r)throw A.b(A.ab(q))
else if(r==null){s.d=null
return!1}else{s.d=s.$ti.j("1?").a(r.a)
s.c=r.b
return!0}},
$iV:1}
A.fe.prototype={
$2(a,b){this.a.n(0,this.b.a(a),this.c.a(b))},
$S:24}
A.Z.prototype={
gD(a){return new A.P(a,this.gm(a),A.ay(a).j("P<Z.E>"))},
W(a,b){return this.l(a,b)},
gK(a){return this.gm(a)===0},
gcu(a){return this.gm(a)!==0},
gA(a){if(this.gm(a)===0)throw A.b(A.bo())
return this.l(a,0)},
ad(a,b){var s
if(this.gm(a)===0)return""
s=A.jX("",a,b)
return s.charCodeAt(0)==0?s:s},
aC(a,b,c){var s=A.ay(a)
return new A.r(a,s.a1(c).j("1(Z.E)").a(b),s.j("@<Z.E>").a1(c).j("r<1,2>"))},
an(a,b,c,d){var s,r,q
d.a(b)
A.ay(a).a1(d).j("1(1,Z.E)").a(c)
s=this.gm(a)
for(r=b,q=0;q<s;++q){r=c.$2(r,this.l(a,q))
if(s!==this.gm(a))throw A.b(A.ab(a))}return r},
ak(a,b){return A.X(a,b,null,A.ay(a).j("Z.E"))},
aX(a,b){return A.X(a,0,A.c0(b,"count",t.S),A.ay(a).j("Z.E"))},
k(a,b){var s
A.ay(a).j("Z.E").a(b)
s=this.gm(a)
this.sm(a,s+1)
this.n(a,s,b)},
d0(a,b,c){var s,r=this,q=r.gm(a),p=c-b
for(s=c;s<q;++s)r.n(a,s-p,r.l(a,s))
r.sm(a,q-p)},
aF(a,b,c){var s,r=this.gm(a)
if(c==null)c=r
A.ce(b,c,r)
A.ce(b,c,this.gm(a))
s=A.ay(a).j("Z.E")
s=A.n(A.X(a,b,c,s),s)
return s},
aS(a,b){var s
for(s=0;s<this.gm(a);++s)if(this.l(a,s)===b)return s
return-1},
aW(a,b){var s=this.l(a,b)
this.d0(a,b,b+1)
return s},
q(a){return A.jm(a,"[","]")},
$iG:1,
$im:1,
$ij:1}
A.ak.prototype={
Z(a,b){var s,r,q,p=A.w(this)
p.j("~(ak.K,ak.V)").a(b)
for(s=this.ga6(),s=s.gD(s),p=p.j("ak.V");s.p();){r=s.gu()
q=this.l(0,r)
b.$2(r,q==null?p.a(q):q)}},
gm(a){var s=this.ga6()
return s.gm(s)},
gK(a){var s=this.ga6()
return s.gK(s)},
q(a){return A.iq(this)},
$ia_:1}
A.ir.prototype={
$2(a,b){var s,r=this.a
if(!r.a)this.b.a+=", "
r.a=!1
r=this.b
s=A.F(a)
r.a=(r.a+=s)+": "
s=A.F(b)
r.a+=s},
$S:11}
A.e0.prototype={
n(a,b,c){var s=this.$ti
s.c.a(b)
s.y[1].a(c)
throw A.b(A.aN("Cannot modify unmodifiable map"))}}
A.cJ.prototype={
l(a,b){return this.a.l(0,b)},
n(a,b,c){var s=this.$ti
this.a.n(0,s.c.a(b),s.y[1].a(c))},
Z(a,b){this.a.Z(0,this.$ti.j("~(1,2)").a(b))},
gK(a){return this.a.a===0},
gm(a){return this.a.a},
ga6(){var s=this.a
return new A.Y(s,A.w(s).j("Y<1>"))},
q(a){return A.iq(this.a)},
gb_(){var s=this.a
return new A.b4(s,A.w(s).j("b4<2>"))},
gbA(){var s=this.a
return new A.dc(s,A.w(s).j("dc<1,2>"))},
$ia_:1}
A.dC.prototype={}
A.bQ.prototype={
C(a,b){var s
A.w(this).j("m<1>").a(b)
for(s=b.gD(b);s.p();)this.k(0,s.gu())},
q(a){return A.jm(this,"{","}")},
aD(a,b){var s,r
A.w(this).j("1(1,1)").a(b)
s=this.gD(this)
if(!s.p())throw A.b(A.bo())
r=s.gu()
while(s.p())r=b.$2(r,s.gu())
return r},
an(a,b,c,d){var s,r
d.a(b)
A.w(this).a1(d).j("1(1,2)").a(c)
for(s=this.gD(this),r=b;s.p();)r=c.$2(r,s.gu())
return r},
$iG:1,
$im:1,
$ieK:1}
A.dV.prototype={}
A.cR.prototype={}
A.eW.prototype={
l(a,b){var s,r=this.b
if(r==null)return this.c.l(0,b)
else if(typeof b!="string")return null
else{s=r[b]
return typeof s=="undefined"?this.dM(b):s}},
gm(a){return this.b==null?this.c.a:this.ar().length},
gK(a){return this.gm(0)===0},
ga6(){if(this.b==null){var s=this.c
return new A.Y(s,A.w(s).j("Y<1>"))}return new A.eX(this)},
n(a,b,c){var s,r,q=this
A.aP(b)
if(q.b==null)q.c.n(0,b,c)
else if(q.a5(b)){s=q.b
s[b]=c
r=q.a
if(r==null?s!=null:r!==s)r[b]=null}else q.e9().n(0,b,c)},
a5(a){if(this.b==null)return this.c.a5(a)
return Object.prototype.hasOwnProperty.call(this.a,a)},
Z(a,b){var s,r,q,p,o=this
t.cA.a(b)
if(o.b==null)return o.c.Z(0,b)
s=o.ar()
for(r=0;r<s.length;++r){q=s[r]
p=o.b[q]
if(typeof p=="undefined"){p=A.j1(o.a[q])
o.b[q]=p}b.$2(q,p)
if(s!==o.c)throw A.b(A.ab(o))}},
ar(){var s=t.bM.a(this.c)
if(s==null)s=this.c=A.c(Object.keys(this.a),t.s)
return s},
e9(){var s,r,q,p,o,n=this
if(n.b==null)return n.c
s=A.t(t.N,t.cp)
r=n.ar()
for(q=0;p=r.length,q<p;++q){o=r[q]
s.n(0,o,n.l(0,o))}if(p===0)B.a.k(r,"")
else B.a.bv(r)
n.a=n.b=null
return n.c=s},
dM(a){var s
if(!Object.prototype.hasOwnProperty.call(this.a,a))return null
s=A.j1(this.a[a])
return this.b[a]=s}}
A.eX.prototype={
gm(a){return this.a.gm(0)},
W(a,b){var s=this.a
if(s.b==null)s=s.ga6().W(0,b)
else{s=s.ar()
if(!(b>=0&&b<s.length))return A.d(s,b)
s=s[b]}return s},
gD(a){var s=this.a
if(s.b==null){s=s.ga6()
s=s.gD(s)}else{s=s.ar()
s=new J.c4(s,s.length,A.q(s).j("c4<1>"))}return s}}
A.iN.prototype={
$0(){var s,r
try{s=new TextDecoder("utf-8",{fatal:true})
return s}catch(r){}return null},
$S:12}
A.iM.prototype={
$0(){var s,r
try{s=new TextDecoder("utf-8",{fatal:false})
return s}catch(r){}return null},
$S:12}
A.cv.prototype={}
A.eg.prototype={}
A.ei.prototype={}
A.db.prototype={
q(a){var s=A.ej(this.a)
return(this.b!=null?"Converting object to an encodable object failed:":"Converting object did not return an encodable object:")+" "+s}}
A.es.prototype={
q(a){return"Cyclic error in JSON stringify"}}
A.er.prototype={
el(a,b){var s=A.q3(a,this.gen().a)
return s},
aA(a,b){var s=A.p7(a,this.geo().b,null)
return s},
geo(){return B.mh},
gen(){return B.mg}}
A.fc.prototype={}
A.fb.prototype={}
A.iE.prototype={
cC(a){var s,r,q,p,o,n,m=a.length
for(s=this.c,r=0,q=0;q<m;++q){p=a.charCodeAt(q)
if(p>92){if(p>=55296){o=p&64512
if(o===55296){n=q+1
n=!(n<m&&(a.charCodeAt(n)&64512)===56320)}else n=!1
if(!n)if(o===56320){o=q-1
o=!(o>=0&&(a.charCodeAt(o)&64512)===55296)}else o=!1
else o=!0
if(o){if(q>r)s.a+=B.q.aq(a,r,q)
r=q+1
o=A.M(92)
s.a+=o
o=A.M(117)
s.a+=o
o=A.M(100)
s.a+=o
o=p>>>8&15
o=A.M(o<10?48+o:87+o)
s.a+=o
o=p>>>4&15
o=A.M(o<10?48+o:87+o)
s.a+=o
o=p&15
o=A.M(o<10?48+o:87+o)
s.a+=o}}continue}if(p<32){if(q>r)s.a+=B.q.aq(a,r,q)
r=q+1
o=A.M(92)
s.a+=o
switch(p){case 8:o=A.M(98)
s.a+=o
break
case 9:o=A.M(116)
s.a+=o
break
case 10:o=A.M(110)
s.a+=o
break
case 12:o=A.M(102)
s.a+=o
break
case 13:o=A.M(114)
s.a+=o
break
default:o=A.M(117)
s.a+=o
o=A.M(48)
s.a=(s.a+=o)+o
o=p>>>4&15
o=A.M(o<10?48+o:87+o)
s.a+=o
o=p&15
o=A.M(o<10?48+o:87+o)
s.a+=o
break}}else if(p===34||p===92){if(q>r)s.a+=B.q.aq(a,r,q)
r=q+1
o=A.M(92)
s.a+=o
o=A.M(p)
s.a+=o}}if(r===0)s.a+=a
else if(r<m)s.a+=B.q.aq(a,r,m)},
b5(a){var s,r,q,p
for(s=this.a,r=s.length,q=0;q<r;++q){p=s[q]
if(a==null?p==null:a===p)throw A.b(new A.es(a,null))}B.a.k(s,a)},
b0(a){var s,r,q,p,o=this
if(o.cB(a))return
o.b5(a)
try{s=o.b.$1(a)
if(!o.cB(s)){q=A.kt(a,null,o.gca())
throw A.b(q)}q=o.a
if(0>=q.length)return A.d(q,-1)
q.pop()}catch(p){r=A.aE(p)
q=A.kt(a,r,o.gca())
throw A.b(q)}},
cB(a){var s,r,q=this
if(typeof a=="number"){if(!isFinite(a))return!1
q.c.a+=B.f.q(a)
return!0}else if(a===!0){q.c.a+="true"
return!0}else if(a===!1){q.c.a+="false"
return!0}else if(a==null){q.c.a+="null"
return!0}else if(typeof a=="string"){s=q.c
s.a+='"'
q.cC(a)
s.a+='"'
return!0}else if(t.j.b(a)){q.b5(a)
q.eR(a)
s=q.a
if(0>=s.length)return A.d(s,-1)
s.pop()
return!0}else if(t.f.b(a)){q.b5(a)
r=q.eS(a)
s=q.a
if(0>=s.length)return A.d(s,-1)
s.pop()
return r}else return!1},
eR(a){var s,r,q=this.c
q.a+="["
s=J.bf(a)
if(s.gcu(a)){this.b0(s.l(a,0))
for(r=1;r<s.gm(a);++r){q.a+=","
this.b0(s.l(a,r))}}q.a+="]"},
eS(a){var s,r,q,p,o,n,m=this,l={}
if(a.gK(a)){m.c.a+="{}"
return!0}s=a.gm(a)*2
r=A.N(s,null,!1,t.X)
q=l.a=0
l.b=!0
a.Z(0,new A.iF(l,r))
if(!l.b)return!1
p=m.c
p.a+="{"
for(o='"';q<s;q+=2,o=',"'){p.a+=o
m.cC(A.aP(r[q]))
p.a+='":'
n=q+1
if(!(n<s))return A.d(r,n)
m.b0(r[n])}p.a+="}"
return!0}}
A.iF.prototype={
$2(a,b){var s,r
if(typeof a!="string")this.a.b=!1
s=this.b
r=this.a
B.a.n(s,r.a++,a)
B.a.n(s,r.a++,b)},
$S:11}
A.iD.prototype={
gca(){var s=this.c.a
return s.charCodeAt(0)==0?s:s}}
A.eQ.prototype={
by(a,b){t.L.a(a)
return(b===!0?B.xO:B.xN).az(a)},
ek(a){return this.by(a,null)}}
A.iw.prototype={
az(a){var s,r,q,p=a.length,o=A.ce(0,null,p)
if(o===0)return new Uint8Array(0)
s=new Uint8Array(o*3)
r=new A.iO(s)
if(r.dC(a,0,o)!==o){q=o-1
if(!(q>=0&&q<p))return A.d(a,q)
r.bu()}return B.b0.aF(s,0,r.b)}}
A.iO.prototype={
bu(){var s,r=this,q=r.c,p=r.b,o=r.b=p+1
q.$flags&2&&A.b_(q)
s=q.length
if(!(p<s))return A.d(q,p)
q[p]=239
p=r.b=o+1
if(!(o<s))return A.d(q,o)
q[o]=191
r.b=p+1
if(!(p<s))return A.d(q,p)
q[p]=189},
ed(a,b){var s,r,q,p,o,n=this
if((b&64512)===56320){s=65536+((a&1023)<<10)|b&1023
r=n.c
q=n.b
p=n.b=q+1
r.$flags&2&&A.b_(r)
o=r.length
if(!(q<o))return A.d(r,q)
r[q]=s>>>18|240
q=n.b=p+1
if(!(p<o))return A.d(r,p)
r[p]=s>>>12&63|128
p=n.b=q+1
if(!(q<o))return A.d(r,q)
r[q]=s>>>6&63|128
n.b=p+1
if(!(p<o))return A.d(r,p)
r[p]=s&63|128
return!0}else{n.bu()
return!1}},
dC(a,b,c){var s,r,q,p,o,n,m,l,k=this
if(b!==c){s=c-1
if(!(s>=0&&s<a.length))return A.d(a,s)
s=(a.charCodeAt(s)&64512)===55296}else s=!1
if(s)--c
for(s=k.c,r=s.$flags|0,q=s.length,p=a.length,o=b;o<c;++o){if(!(o<p))return A.d(a,o)
n=a.charCodeAt(o)
if(n<=127){m=k.b
if(m>=q)break
k.b=m+1
r&2&&A.b_(s)
s[m]=n}else{m=n&64512
if(m===55296){if(k.b+4>q)break
m=o+1
if(!(m<p))return A.d(a,m)
if(k.ed(n,a.charCodeAt(m)))o=m}else if(m===56320){if(k.b+3>q)break
k.bu()}else if(n<=2047){m=k.b
l=m+1
if(l>=q)break
k.b=l
r&2&&A.b_(s)
if(!(m<q))return A.d(s,m)
s[m]=n>>>6|192
k.b=l+1
s[l]=n&63|128}else{m=k.b
if(m+2>=q)break
l=k.b=m+1
r&2&&A.b_(s)
if(!(m<q))return A.d(s,m)
s[m]=n>>>12|224
m=k.b=l+1
if(!(l<q))return A.d(s,l)
s[l]=n>>>6&63|128
k.b=m+1
if(!(m<q))return A.d(s,m)
s[m]=n&63|128}}}return o}}
A.eR.prototype={
az(a){return new A.iL(this.a).d6(t.L.a(a),0,null,!0)}}
A.iL.prototype={
d6(a,b,c,d){var s,r,q,p,o,n,m,l=this
t.L.a(a)
s=A.ce(b,c,a.length)
if(b===s)return""
if(a instanceof Uint8Array){r=a
q=r
p=0}else{q=A.pu(a,b,s)
s-=b
p=b
b=0}if(s-b>=15){o=l.a
n=A.pt(o,q,b,s)
if(n!=null){if(!o)return n
if(n.indexOf("\ufffd")<0)return n}}n=l.b9(q,b,s,!0)
o=l.b
if((o&1)!==0){m=A.pv(o)
l.b=0
throw A.b(A.kp(m,a,p+l.c))}return n},
b9(a,b,c,d){var s,r,q=this
if(c-b>1000){s=B.b.t(b+c,2)
r=q.b9(a,b,s,!1)
if((q.b&1)!==0)return r
return r+q.b9(a,s,c,d)}return q.em(a,b,c,d)},
em(a,b,a0,a1){var s,r,q,p,o,n,m,l,k=this,j="AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFFFFFFFFFFFFFFFFGGGGGGGGGGGGGGGGHHHHHHHHHHHHHHHHHHHHHHHHHHHIHHHJEEBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBKCCCCCCCCCCCCDCLONNNMEEEEEEEEEEE",i=" \x000:XECCCCCN:lDb \x000:XECCCCCNvlDb \x000:XECCCCCN:lDb AAAAA\x00\x00\x00\x00\x00AAAAA00000AAAAA:::::AAAAAGG000AAAAA00KKKAAAAAG::::AAAAA:IIIIAAAAA000\x800AAAAA\x00\x00\x00\x00 AAAAA",h=65533,g=k.b,f=k.c,e=new A.bh(""),d=b+1,c=a.length
if(!(b>=0&&b<c))return A.d(a,b)
s=a[b]
A:for(r=k.a;;){for(;;d=o){if(!(s>=0&&s<256))return A.d(j,s)
q=j.charCodeAt(s)&31
f=g<=32?s&61694>>>q:(s&63|f<<6)>>>0
p=g+q
if(!(p>=0&&p<144))return A.d(i,p)
g=i.charCodeAt(p)
if(g===0){p=A.M(f)
e.a+=p
if(d===a0)break A
break}else if((g&1)!==0){if(r)switch(g){case 69:case 67:p=A.M(h)
e.a+=p
break
case 65:p=A.M(h)
e.a+=p;--d
break
default:p=A.M(h)
e.a=(e.a+=p)+p
break}else{k.b=g
k.c=d-1
return""}g=0}if(d===a0)break A
o=d+1
if(!(d>=0&&d<c))return A.d(a,d)
s=a[d]}o=d+1
if(!(d>=0&&d<c))return A.d(a,d)
s=a[d]
if(s<128){for(;;){if(!(o<a0)){n=a0
break}m=o+1
if(!(o>=0&&o<c))return A.d(a,o)
s=a[o]
if(s>=128){n=m-1
o=m
break}o=m}if(n-d<20)for(l=d;l<n;++l){if(!(l<c))return A.d(a,l)
p=A.M(a[l])
e.a+=p}else{p=A.bv(a,d,n)
e.a+=p}if(n===a0)break A
d=o}else d=o}if(a1&&g>32)if(r){c=A.M(h)
e.a+=c}else{k.b=77
k.c=a0
return""}k.b=g
k.c=f
c=e.a
return c.charCodeAt(0)==0?c:c}}
A.c6.prototype={
gex(){return 1000*this.a+this.b},
H(a,b){var s
if(b==null)return!1
s=!1
if(b instanceof A.c6)if(this.a===b.a)s=this.b===b.b
return s},
gL(a){return A.cd(this.a,this.b,B.e,B.e,B.e,B.e)},
B(a,b){var s
t.df.a(b)
s=B.b.B(this.a,b.a)
if(s!==0)return s
return B.b.B(this.b,b.b)},
q(a){var s=this,r=A.n3(A.oX(s)),q=A.eh(A.oV(s)),p=A.eh(A.oR(s)),o=A.eh(A.oS(s)),n=A.eh(A.oU(s)),m=A.eh(A.oW(s)),l=A.ko(A.oT(s)),k=s.b,j=k===0?"":A.ko(k)
return r+"-"+q+"-"+p+" "+o+":"+n+":"+m+"."+l+j},
$ib0:1}
A.eT.prototype={
q(a){return this.U()},
$iaq:1}
A.Q.prototype={}
A.ea.prototype={
q(a){var s=this.a
if(s!=null)return"Assertion failed: "+A.ej(s)
return"Assertion failed"}}
A.dB.prototype={}
A.bg.prototype={
gbd(){return"Invalid argument"+(!this.a?"(s)":"")},
gbc(){return""},
q(a){var s=this,r=s.c,q=r==null?"":" ("+r+")",p=s.d,o=p==null?"":": "+A.F(p),n=s.gbd()+q+o
if(!s.a)return n
return n+s.gbc()+": "+A.ej(s.gbB())},
gbB(){return this.b}}
A.cL.prototype={
gbB(){return A.lT(this.b)},
gbd(){return"RangeError"},
gbc(){var s,r=this.e,q=this.f
if(r==null)s=q!=null?": Not less than or equal to "+A.F(q):""
else if(q==null)s=": Not greater than or equal to "+A.F(r)
else if(q>r)s=": Not in inclusive range "+A.F(r)+".."+A.F(q)
else s=q<r?": Valid value range is empty":": Only valid value is "+A.F(r)
return s}}
A.ek.prototype={
gbB(){return A.u(this.b)},
gbd(){return"RangeError"},
gbc(){if(A.u(this.b)<0)return": index must not be negative"
var s=this.f
if(s===0)return": no indices are valid"
return": index should be less than "+s},
gm(a){return this.f}}
A.dD.prototype={
q(a){return"Unsupported operation: "+this.a}}
A.eO.prototype={
q(a){return"UnimplementedError: "+this.a}}
A.cM.prototype={
q(a){return"Bad state: "+this.a}}
A.ef.prototype={
q(a){var s=this.a
if(s==null)return"Concurrent modification during iteration."
return"Concurrent modification during iteration: "+A.ej(s)+"."}}
A.eF.prototype={
q(a){return"Out of Memory"},
$iQ:1}
A.dz.prototype={
q(a){return"Stack Overflow"},
$iQ:1}
A.iA.prototype={
q(a){return"Exception: "+this.a}}
A.d6.prototype={
q(a){var s=this.a,r=""!==s?"FormatException: "+s:"FormatException",q=this.c
return q!=null?r+(" (at offset "+A.F(q)+")"):r}}
A.m.prototype={
aD(a,b){var s,r
A.w(this).j("m.E(m.E,m.E)").a(b)
s=this.gD(this)
if(!s.p())throw A.b(A.bo())
r=s.gu()
while(s.p())r=b.$2(r,s.gu())
return r},
gm(a){var s,r=this.gD(this)
for(s=0;r.p();)++s
return s},
W(a,b){var s,r
A.bu(b,"index")
s=this.gD(this)
for(r=b;s.p();){if(r===0)return s.gu();--r}throw A.b(A.jl(b,b-r,this,"index"))},
q(a){return A.n6(this,"(",")")}}
A.b6.prototype={
q(a){return"MapEntry("+A.F(this.a)+": "+A.F(this.b)+")"}}
A.dv.prototype={
gL(a){return A.D.prototype.gL.call(this,0)},
q(a){return"null"}}
A.D.prototype={$iD:1,
H(a,b){return this===b},
gL(a){return A.dx(this)},
q(a){return"Instance of '"+A.eH(this)+"'"},
gac(a){return A.m9(this)},
toString(){return this.q(this)}}
A.bO.prototype={
gD(a){return new A.eI(this.a)}}
A.eI.prototype={
gu(){return this.d},
p(){var s,r,q,p=this,o=p.b=p.c,n=p.a,m=n.length
if(o===m){p.d=-1
return!1}if(!(o<m))return A.d(n,o)
s=n.charCodeAt(o)
r=o+1
if((s&64512)===55296&&r<m){if(!(r<m))return A.d(n,r)
q=n.charCodeAt(r)
if((q&64512)===56320){p.c=r+1
p.d=65536+((s&1023)<<10)+(q&1023)
return!0}}p.c=r
p.d=s
return!0},
$iV:1}
A.bh.prototype={
gm(a){return this.a.length},
q(a){var s=this.a
return s.charCodeAt(0)==0?s:s},
$ip2:1}
A.iB.prototype={
ey(a){if(a<=0||a>4294967296)throw A.b(A.p_("max must be in range 0 < max \u2264 2^32, was "+a))
return Math.random()*a>>>0}}
A.a.prototype={
H(a,b){if(b==null)return!1
return b instanceof A.a&&b.a===this.a},
gL(a){return this.a}}
A.f5.prototype={
i(a){var s,r,q,p,o,n,m=this
if(a>32)throw A.b(B.wx)
s=m.c
if(s+a>m.b)throw A.b(B.wf)
for(r=m.a,q=r.length,p=0,o=0;o<a;++o){n=s>>>3
if(!(n<q))return A.d(r,n)
p=(p<<1|B.b.bn(r[n],7-(s&7))&1)>>>0;++s
m.c=s}return p}}
A.ec.prototype={
gv(a){return this.a.length*8+this.d},
h(a,b){var s,r,q,p,o,n,m=this
if(b>32||a<0)throw A.b(B.wp)
if(b<32&&a>=B.b.F(1,b))throw A.b(B.wl)
for(s=b-1,r=m.b,q=m.a;s>=0;--s){p=B.b.ai(a,s)&1
o=m.c
n=m.d
o=(o|B.b.P(p,7-n))>>>0
m.c=o;++n
m.d=n
r.a+=""+p
if(n===8){B.a.k(q,o)
m.d=m.c=0}}},
aE(){var s=A.n(this.a,t.S)
if(this.d!==0)B.a.k(s,this.c)
return new Uint8Array(A.aD(s))}}
A.ih.prototype={
$1(a){var s=this.a
if(!B.a.V(s,a))B.a.k(s,a)},
$S:44}
A.ij.prototype={
$0(){var s,r,q=this.b,p=this.a,o=q.bD(p.a)
if(o==null){s=p.a
if(s!=null){q=q.d.l(0,s)
r=q!=null}else r=!1
q=r?B.a2:B.a1
throw A.b(A.ds(q,r?"MCOtxt model for "+B.q.eM(p.a.b)+" is unavailable":"Language token without active MCOtxt language"))}return o},
$S:51}
A.ik.prototype={
$2(a,b){var s=a.y.l(0,b),r=this.a,q=r.e
if(q&&s==null)throw A.b(B.wq)
q=s!=null&&r.d!==q?s:b
B.a.k(this.b,q)
r.b=B.aj
r.c=b
r.e=!1
this.c.$1(A.lr(a.a))},
$S:54}
A.ii.prototype={
$0(){if(!this.a.e)return
throw A.b(B.wt)},
$S:13}
A.id.prototype={
$1(a){return t.w.a(a).a},
$S:62}
A.ie.prototype={
$1(a){return B.q.eC(B.b.eL(A.u(a),16),2,"0")},
$S:26}
A.dJ.prototype={
U(){return"_MCOtxtWireMode."+this.b}}
A.dI.prototype={}
A.iH.prototype={}
A.cO.prototype={}
A.iG.prototype={
gd_(){var s,r=this,q=r.f
if(q===$){s=A.p4(r.a,r.d)
r.f!==$&&A.qG()
r.f=s
q=s}return q},
aG(a1,a2,a3){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b=this,a=null,a0=b.a
if(a1>=a0.length)return B.xS
s=a2.ga8()
r=a3.a
q=a3.b
p=q==null?-1:q
o=""+a1+"|"+s+"|"+r.a+"|"+p
p=b.e
n=p.l(0,o)
if(n!=null)return n
if(!(a1<a0.length))return A.d(a0,a1)
m=a0[a1]
l=A.c([],t.eZ)
k=$.ke().l(0,m)
if(k!=null)B.a.k(l,b.aG(a1+1,a2,A.lY(m,r,q)).eE(new A.al(B.xW,k,a,a),8,1,1,B.cK))
a0=b.d
j=a0.bD(a2)
if(j!=null)b.cM(l,j,a1,a3,a2)
i=b.e4(a2)
h=a0.bD(i)
if(h!=null){i.toString
b.cO(l,B.y2,6,1,h,a1,B.R,i,1)}for(a0=a0.c,s=a0.length,g=0;g<s;++g){f=a0[g]
r=f.a
if(r===a2||r===i)continue
b.cN(l,new A.al(B.y_,r.ga8(),a,a),17,1,f,1,a1,B.R,r)}if(l.length===0){e=b.ea(a1)
a0=e.b
s=e.a
r=s.length
d=14+r*8
B.a.k(l,b.aG(a1+a0,a2,B.R).eG(new A.al(B.y1,0,s,e.c),d,a0,d,r,a0,1))}B.a.J(l,A.qD())
c=B.a.gA(l)
p.n(0,o,c)
return c},
b3(a,b,c,d,e,f,g,h,i,j){var s,r,q,p,o,n,m,l
t.gd.a(a)
s=this.a
if(!(g<s.length))return A.d(s,g)
s=s[g]
r=this.gd_()
q=A.p9(e,s,h,r.b.V(0,g))
if(q==null)return
s=this.aG(g+1,i,new A.cO(B.aj,q.c))
p=q.a
o=q.b
n=q.d
m=q.e
l=s.eH(p,o,1,q.f,m,q.r,A.lr(e.a),n)
if(r.a.V(0,g))l=l.eD(B.y3,9)
B.a.k(a,b!=null?l.eF(b,c,d,f,j):l)},
cM(a,b,c,d,e){return this.b3(a,null,0,0,b,0,c,d,e,0)},
cO(a,b,c,d,e,f,g,h,i){return this.b3(a,b,c,d,e,0,f,g,h,i)},
cN(a,b,c,d,e,f,g,h,i){return this.b3(a,b,c,d,e,f,g,h,i,0)},
e4(a){var s,r=this.c
if(r==null)return null
s=this.b
if(a===s)return r
if(a===r)return s
return null},
dK(a){var s,r,q
if($.ke().a5(a))return!0
for(s=this.d.c,r=s.length,q=0;q<r;++q)if(s[q].bE(a)!=null)return!0
return!1},
ea(a){var s,r,q,p,o,n,m=A.c([],t.t)
for(s=this.a,r=a,q=0;r<s.length;++r){if(this.dK(s[r]))break
if(!(r<s.length))return A.d(s,r)
p=B.al.az(A.M(s[r]))
o=m.length
if(o!==0&&o+p.length>32)break
B.a.C(m,p);++q
if(m.length===32)break}if(q===0){if(!(a<s.length))return A.d(s,a)
B.a.C(m,B.al.az(A.M(s[a])))
q=1}o=new Uint8Array(A.aD(m))
n=a+q
A.ce(a,n,s.length)
return new A.iP(o,q,A.bv(A.X(s,a,n,A.q(s).c),0,null))}}
A.eS.prototype={}
A.dF.prototype={}
A.dG.prototype={}
A.ix.prototype={
ew(a){var s,r,q,p,o,n,m,l,k,j,i=this.c,h=i.d,g=a.c,f=g.d
if(h!==f)return h>f
h=this.a
f=this.b
s=A.eA(h,f)?12:28
r=i.a
q=a.a
p=a.b
o=A.eA(q,p)?12:28
n=g.a
if(s+r!==o+n){i=A.eA(h,f)?12:28
h=A.eA(q,p)?12:28
return i+r<h+n}i=i.c
g=g.c
if(i!==g)return i<g
m=1+(f==null?0:1)
l=1+(p==null?0:1)
if(m!==l)return m<l
k=h.ga8()
j=q.ga8()
if(k!==j)return k<j
return A.jS(f)<A.jS(p)}}
A.b8.prototype={
aV(a,b,c,d,e,f,g,h,i,j,k,l){return this.cv(A.c([a],t.F),b,c,0,d,e,0,f,0,0,g,h,0,i,j,k,l)},
eE(a,b,c,d,e){return this.aV(a,b,c,0,0,d,e,0,0,0,0,0)},
eG(a,b,c,d,e,f,g){return this.aV(a,b,c,0,0,0,null,0,d,e,f,g)},
eD(a,b){return this.aV(a,b,0,0,0,0,null,0,0,0,0,0)},
eF(a,b,c,d,e){return this.aV(a,b,0,c,d,0,null,e,0,0,0,0)},
cv(a,b,c,d,e,f,g,h,i,j,k,l,m,a0,a1,a2,a3){var s,r,q,p,o,n=this
t.bk.a(a)
s=A.c([],t.J)
if(k!=null)B.a.k(s,k)
for(r=n.CW,q=r.length,p=0;p<r.length;r.length===q||(0,A.l)(r),++p){o=r[p]
if(!B.a.V(s,o))B.a.k(s,o)}r=a.length
q=A.n(a,t.ej)
B.a.C(q,n.ch)
return new A.b8(n.a+b,n.b+r,n.c+e,n.d+c,n.e+j,n.f+a3,n.r+a2,n.w+a1,n.x+a0,n.y+m,n.z+g,n.Q+d,n.as+h,n.at+i,n.ax+l,n.ay+f,q,s)},
eH(a,b,c,d,e,f,g,h){return this.cv(a,b,c,d,0,0,e,0,f,0,g,0,h,0,0,0,0)}}
A.dW.prototype={}
A.aX.prototype={
U(){return"_MCOtxtTokenType."+this.b}}
A.al.prototype={}
A.iP.prototype={}
A.a8.prototype={
U(){return"MCOtxtCodecError."+this.b}}
A.H.prototype={
q(a){return"MCOtxtCodecException("+this.a.q(0)+"): "+this.b}}
A.eC.prototype={}
A.il.prototype={}
A.eB.prototype={}
A.aj.prototype={
U(){return"MCOtxtLanguageId."+this.b},
ga8(){switch(this.a){case 0:var s=0
break
case 1:s=1
break
case 2:s=2
break
case 3:s=3
break
case 4:s=4
break
case 5:s=5
break
case 6:s=6
break
default:s=null}return s}}
A.aB.prototype={
U(){return"MCOtxtTableId."+this.b}}
A.aM.prototype={
cJ(a,b,c,d,e,f,g,h){var s,r,q,p,o,n=this,m=n.d,l=m.length
if(l>32)throw A.b(A.aR("MCOtxt primary table is limited to 32 symbols"))
s=n.e.length
if(s>32)throw A.b(A.aR("MCOtxt extension table is limited to 32 symbols"))
if(!B.a.V(m,32))throw A.b(A.aR("MCOtxt primary table must contain SPACE"))
m=n.r
if(m.length!==4)throw A.b(A.aR("MCOtxt startTop4 must contain exactly 4 symbols"))
r=n.w
if(r.length!==4)throw A.b(A.aR("MCOtxt punctStartTop4 must contain exactly 4 symbols"))
q=n.f
p=q.length
if(p!==l+s||B.a.aP(q,new A.io()))throw A.b(A.aR("MCOtxt top4 must contain one 4-symbol row per symbol"))
n.br(m,"startTop4")
n.br(r,"punctStartTop4")
for(o=0;o<p;++o)n.br(q[o],"top4["+o+"]")},
bE(a){if(this.as.a5(a))return a
return this.x.l(0,a)},
cA(a,b){var s,r,q=this
if(a===B.G)return q.r
if(a===B.cJ)return q.w
if(b==null)return B.n
s=q.as.l(0,b)
if(s==null)r=B.n
else{r=q.f
if(s>>>0!==s||s>=r.length)return A.d(r,s)
r=r[s]}return r},
br(a,b){var s,r,q,p=A.a4(t.S)
for(s=J.ao(t.L.a(a)),r=this.as;s.p();){q=s.gu()
if(!r.a5(q))throw A.b(A.aR("MCOtxt "+b+" contains an unknown symbol"))
if(!p.k(0,q))throw A.b(A.aR("MCOtxt "+b+" contains duplicate symbols"))}}}
A.im.prototype={
$1(a){return A.S(t.l.a(a),t.S)},
$S:29}
A.io.prototype={
$1(a){return J.J(t.L.a(a))!==4},
$S:33}
A.cI.prototype={
U(){return"MCOtxtPredictionContextKind."+this.b}}
A.eD.prototype={
aU(a){var s=(a==null?null:this.d.l(0,a))!=null||null
return s===!0},
bD(a){var s=a==null?null:this.d.l(0,a)
return s!=null?s:null}}
A.ip.prototype={
$1(a){t.w.a(a)
return!0},
$S:34}
A.fi.prototype={
$0(){var s=A.bq(this.a),r=A.q(s)
return A.S(new A.r(s,r.j("@(1)").a(new A.fh()),r.j("r<1,@>")),t.bz)},
$S:35}
A.fh.prototype={
$1(a){A.u(a)
if(!(a>=0&&a<512))return A.d(B.U,a)
return B.U[a]},
$S:36}
A.fg.prototype={
$0(){var s,r,q=A.bq(this.a),p=t.S
p=A.t(p,p)
for(s=q.length,r=0;r<s;++r)p.n(0,q[r],r)
return p},
$S:7}
A.a0.prototype={
U(){return"PaletteProfile."+this.b}}
A.aS.prototype={
U(){return"ImageMode."+this.b}}
A.bP.prototype={
U(){return"ScanMode."+this.b}}
A.dh.prototype={
U(){return"MCOImageEncodingVersion."+this.b}}
A.et.prototype={}
A.b1.prototype={}
A.fj.prototype={}
A.aU.prototype={
q(a){return A.m9(this).q(0)+": "+this.a}}
A.i.prototype={}
A.f.prototype={}
A.dj.prototype={}
A.aV.prototype={
U(){return"MCOImageV3Container."+this.b}}
A.a5.prototype={
U(){return"MCOImageV3BlockAlgorithm."+this.b}}
A.fk.prototype={
d8(a,a0){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c=this,b=a.length
if(b<3)throw A.b(B.vQ)
s=a[0]
r=A.l6(s>>>4&3)
q=(s&64)!==0
p=B.ae[s&15]
o=new A.iR(a,1)
n=A.nQ(o)
m=n.a
l=n.b
k=o.i(8)
j=A.nv(k>>>5)
i=k&31
h=A.o5(j,i)
if(j===B.Y&&A.K(h))throw A.b(B.u3)
if(j===B.L&&!A.K(h))throw A.b(B.uP)
A.o8(j,h,r)
A.o7(j,h,q)
g=(s&128)!==0?A.bF(p,o.i(A.A(p)),!0):null
switch(j.a){case 0:f=A.fP(c.bX(o,m,l,p,h,r,q),m,l,r)
break
case 1:f=A.fP(c.bX(o,m,l,p,h,B.d,q),m,l,B.d)
break
case 2:f=c.bY(o,m,l,p,h,r,!1,q)
break
case 3:f=c.bY(o,m,l,p,h,r,!0,q)
break
case 4:f=c.bZ(o,m,l,p,!1,q,i)
break
case 5:f=c.bZ(o,m,l,p,!0,q,i)
break
case 6:f=A.N(m*l,A.o1(o,p,i,q),!1,t.S)
break
case 7:f=c.d9(o,m,l,p,q,i)
break
default:f=null}e=o.c
if(e!==0){d=B.b.P(255,e)
e=o.b
if(!(e<b))return A.d(a,e)
if((a[e]&d)!==0)A.k(B.tU)
o.b=e+1
o.c=0}if(o.b!==b)A.k(B.vl)
return new A.et(m,l,p,A.S(f,t.S),g)},
e_(a,b,c,d,e,f,g,h,i){var s,r,q,p,o,n=!1
this.w=!1
r=1000*Date.now()
q=$.mm()+1&255
$.nN=q
p=r^B.b.I(r,8)
p^=p>>>16
p=(p^p>>>24)>>>0
p=(p^B.b.aw(p,32))>>>0
o=(p^B.b.aw(p,40)^q*157)&255
if(o===$.kP)o=o+1&255
$.kP=o
s=o
try{q=this.dl(a,b,c,!1,e,!0,!1,s,i)
return q}finally{this.w=n}},
dl(c8,c9,d0,d1,d2,d3,d4,d5,d6){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0,b1,b2,b3,b4,b5,b6,b7,b8,b9,c0,c1,c2,c3,c4,c5=this,c6={},c7=t.N
c5.a=new A.f0(A.t(c7,t.fE))
c5.c=A.t(t.fL,t.aG)
c5.d=A.t(c7,t.W)
c7=t.L
c5.e=A.t(t.dg,c7)
c5.f=A.t(c7,t.bh)
c5.r=A.t(t.R,t.Q)
s=A.nL(d2)
c7=s===1
r=!c7
q=s===2
c6.a=null
p=new A.fG(c6,!1,d5,new A.fH(),null)
o=c8.e
if(o==null)o=A.ad(c8.c)
n=r?A.nh(c8,o,!0):A.nK(c8,o)
m=r?B.F:B.bX
l=r?B.c3:B.qz
k=r?B.qS:B.r0
j=c5.e7(c8)
if(j!=null)p.$1(j)
for(i=n.length,h=m.length,g=l.length,f=c8.a,e=c8.b,d1=!1,d=0;d<n.length;n.length===i||(0,A.l)(n),++d){c=n[d]
b=c.a
a=c.b
a0=c5.e8(c8,b,a)
if(a0!=null)p.$1(a0)
a1=r?32:12
a2=c5.dV(c8,b,a1,q&&a<=5,r,c7)
for(a=a2.length,a3=0;a3<a2.length;a2.length===a||(0,A.l)(a2),++a3){a4=a2[a3]
a5=a4.c
if(a5==null)a5=A.iZ(b,A.h3(c8,a4.a,r),!1,r)
if(!d1){a6=c5.bM(c8,b,a5,r)
if(a6!=null){a7=a6.a
a8=a7[2]
a9=a7[1]
b0=a7[4]
p.$1(c5.bp(c8,b,a9,a8,a7[3],b0,a5,a4.a,a7[5],r,a4.b))}continue}a7=a4.a
a8=a4.b
b1=c5.e6(c8,b,!1,a5,a7,r,a8)
if(b1!=null)p.$1(b1)
b2=r?B.c5:B.aQ
for(a9=b2.length,b3=0;b3<a9;++b3){b0=b2[b3].a
b4=b0[0]
b5=b0[2]
b6=c5.bp(c8,b,b4,!0,b0[1],b5,a5,a7,b0[3],r,a8)
if(b6!=null)p.$1(b6)}d1=!0}b7=A.nm(c8,b)
if(b7!=null)a=b7.c===f&&b7.d===e
else a=!0
if(a)continue
b8=A.kN(c8,b7)
for(a=b7.c,a7=b7.d,a3=0;a3<h;++a3){b9=m[a3]
c0=A.jK(b8,a,a7,b9)
for(a8=b9!==B.d,b3=0;b3<g;++b3){c1=l[b3]
if(c1===B.h&&a8)continue
c2=c5.e5(c8,c0,c1,b,!0,c7,A.aI(b9,a,a7),r)
if(c2==null)continue
b6=c5.cm(c8,b7,c0,c2,c1,b9,b,!1)
if(b6!=null)p.$1(b6)
c3=c5.cm(c8,b7,c0,c2,c1,b9,b,!0)
if(c3!=null)p.$1(c3)}}}for(i=k.length,g=c8.d,d=0;d<h;++d){b9=m[d]
c0=A.jK(g,f,e,b9)
for(a=b9!==B.d,a3=0;a3<i;++a3){c1=k[a3]
if(A.K(c1)){if(a)continue
c3=c5.aN(c8,c0,c1,b9,o,!0,c7,r)
if(c3!=null)p.$1(c3)
continue}b6=c5.aN(c8,c0,c1,b9,o,!1,c7,r)
if(b6!=null)p.$1(b6)}for(a7=n.length,a3=0;a3<n.length;n.length===a7||(0,A.l)(n),++a3){b=n[a3].a
for(b3=0;b3<7;++b3){c1=B.ry[b3]
if(A.K(c1)){if(a)continue
c3=c5.aN(c8,c0,c1,b9,b,!0,c7,r)
if(c3!=null)p.$1(c3)
continue}b6=c5.aN(c8,c0,c1,b9,b,!1,c7,r)
if(b6!=null)p.$1(b6)}}}c4=c6.a
if(c4==null)throw A.b(B.rI)
A.S([c4],t.U)
return new A.fj(c4)},
e7(a){var s,r,q,p,o,n,m,l,k=null,j=a.d,i=j.length
if(i===0)return k
s=B.a.gA(j)
for(r=0;r<i;++r)if(j[r]!==s)return k
j=a.c
q=s===A.ad(j)
p=q?0:A.W(j,s)
i=A.c([],t.t)
o=new A.ag(i)
A.ev(o,a,B.a_,p&31,q,B.d)
n=a.e
if(n!=null)o.h(A.W(j,n),A.A(j))
if(!q){m=A.A(j)-5
if(m>0)o.h(B.b.I(p,5),m)}o.am()
l=new Uint8Array(A.aD(i))
j=A.O(j)?"dynamic":"fixed"
return A.f7(B.r,s,0,0,k,!1,k,k,k,l.length,0,3,"solidBackground",k,1,B.bD,j,l,0,B.r,B.d,"",n,k)},
e8(a7,a8,a9){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3=null,a4=a7.a,a5=a7.b,a6=this.e0(a7.d,a4,a5,a8,64)
for(s=a6.length,r=a7.c,q=a7.e,p=t.S,o=q!=null,n=t.t,m=r.a,l=a3,k=0;k<a6.length;a6.length===s||(0,A.l)(a6),++k){j=a6[k]
if(B.a.gK(j))continue
i=a8===A.ad(r)
h=j.length-1
g=A.c([],n)
f=new A.ag(g)
e=o?128:0
d=i?64:0
B.a.k(g,(e|d|m|0)&255)
A.lb(f,a4,a5)
f.h(A.nu(B.a0,h&31),8)
if(o)f.h(A.W(r,q),A.A(r))
if(!i)f.h(A.W(r,a8),A.A(r))
e=B.a.aC(j,new A.hl(),p)
c=A.n(e,e.$ti.j("p.E"))
b=A.jB(c)
A.bH(f,r,b)
a=A.eu(b)
a0=A.a6(b.length)
f.h(B.b.I(h,5),1)
for(e=B.a.gD(j);e.p();){d=e.gu()
A.hD(f,d.a,a4,a5,!0)
d=a.l(0,d.b)
d.toString
f.h(d,a0)}if(f.c>0){B.a.k(g,f.b)
f.c=f.b=0}a1=new Uint8Array(A.aD(g))
g=a1.length
e=j.length
d=b.length
a2=new A.b1(a1,"",B.bE,B.d,g,0,!1,a3,a3,a3,a3,a8,q,e,a9,3,a3,d,a3,a0,B.r,B.r,A.O(r)?"dynamic":"fixed","solid-rects")
if(l==null||g<l.e)l=a2}return l},
bM(a,b,c,d){var s,r,q,p,o,n,m,l={}
l.a=null
s=new A.fp(l,this,a,b,c)
s.$5$commonBlockHeader$compactGeometry$deltaGeometry$hybridCommonHeader$sharedLocalPalette(!1,!1,!1,!1,!1)
r=d?B.c5:B.aQ
for(q=r.length,p=0;p<q;++p){o=r[p].a
n=o[0]
m=o[2]
s.$5$commonBlockHeader$compactGeometry$deltaGeometry$hybridCommonHeader$sharedLocalPalette(n,!0,o[1],m,o[3])}return l.a},
bp(a4,a5,a6,a7,a8,a9,b0,b1,b2,b3,b4){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3=null
t.be.a(b1)
k=b3?32:12
j=J.v(b1)
if(j.gm(b1)<2||j.gm(b1)>k)return a3
if(!A.dn(b1))return a3
if(a6&&!a7)return a3
if(a9&&!a6)return a3
if(a8&&!a7)return a3
if(b2&&!a7)return a3
s=this.av(a4,a5,b0,a6,a9,b2)
r=s.a
if(r==null)return a3
j=a4.c
q=a5===A.ad(j)
i=a7?B.N:B.M
h=J.J(r)
p=new A.ag(A.c([],t.t))
A.ev(p,a4,i,h-1,q,B.d)
h=a4.e
if(h!=null)p.h(A.W(j,h),A.A(j))
g=J.bm(p)
try{if(!q)p.h(A.W(j,a5),A.A(j))
if(a7){f=a6?1:0
p.h(f,1)
f=a8?1:0
p.h(f,1)
f=b2?1:0
p.h(f,1)
if(a6)A.le(p,s,a9)
if(b2){f=s.b
f.toString
A.bH(p,j,f)}}o=null
n=0
f=!b3
e=!a6
d=a4.a
c=a4.b
for(;;){b=n
a=J.J(r)
if(typeof b!=="number")return b.aj()
if(!(b<a))break
m=J.e8(r,n)
if(a8){b=n
if(typeof b!=="number")return b.bI()
b=b>0}else b=!1
if(b){b=m.a
a=o
a.toString
A.la(p,b,a)}else A.hD(p,m.a,d,c,a7)
o=m.a
if(a9){l=A.l3(s,n,!0)
b=l?0:1
p.h(b,1)
if(!l){b=p
a=m.b
a0=m.c
b.h(a.a,5)
if(!A.K(a))b.h(a0.a,2)}}else if(e){b=p
a=m.b
a0=m.c
b.h(a.a,5)
if(!A.K(a))b.h(a0.a,2)}if(b2){b=m.d
a=m.b
a0=s.b
a0.toString
this.co(p,b,a,a0,a5,f,A.aI(m.c,m.a.c,m.a.d))}else this.aO(p,m.d,j,m.b,a5,!0,f,A.aI(m.c,m.a.c,m.a.d),b3)
b=n
if(typeof b!=="number")return b.eU()
n=b+1}}catch(a1){if(A.aE(a1) instanceof A.aU)return a3
else throw a1}if(J.bm(p)===g)return a3
J.bm(p)
f=p
f.am()
a2=new Uint8Array(A.aD(f.a))
f=J.J(r)
j=A.O(j)?"dynamic":"fixed"
return A.f7(B.r,a5,0,a3,a3,!1,a3,a3,a3,a2.length,0,3,A.o2(i,a6,a8,a9,b2,b4),a3,a3,B.m9,j,a2,f,B.r,B.d,"",h,a3)},
e6(a,b,c,d,e,f,g){return this.bp(a,b,!1,c,!1,!1,d,e,!1,f,g)},
aL(a,b){var s,r,q,p,o,n=this.b
if(n==null)throw A.b(B.rG)
s=n.x
if(s==null){r=A.c([],t.t)
for(q=n.a,p=q.length,o=0;o<q.length;q.length===p||(0,A.l)(q),++o)B.a.C(r,q[o].b)
n.see(r)
s=r}if(!b){r=n.y
if(r==null){r=this.dL(s,a.c,!1,!1)
n.seA(r)}return r}r=n.z
if(r==null){r=n.c
q=r&&!n.d
p=r&&!n.d
r=r&&!n.d
q=this.bf(s,a.c,p,r,q,!0,n.b)
n.seB(q)
r=q}return r},
bm(a,b){var s,r,q
t.L.a(b)
s=this.b
if(s==null){r=new A.ag(A.c([],t.t))
A.bH(r,a,b)
return r.gv(0)}q=A.bv(b,0,null)
return s.w.a7(q,new A.he(a,b))},
av(a,b,c,d,e,f){var s,r=this,q=r.b
r.b=c
try{s=r.dU(a,b,c,d,e,f)
return s}finally{r.b=q}},
dU(a,b,c,d,e,f){var s,r,q,p=this,o=null
if(f){if(e){if(!c.ch){c.dy=p.cU(a,c.a,b,c.d,c.c)
c.ch=!0}s=c.dy
s.toString
return s}if(d){if(!c.ax){c.db=p.cX(a,c.a,b,c.d,c.c)
c.ax=!0}s=c.db
s.toString
return s}if(!c.ay){c.dx=p.cV(a,c.a,b,c.d,c.c)
c.ay=!0}s=c.dx
s.toString
return s}if(e){if(!c.at){if(!c.Q){c.CW=new A.bl(p.bL(a,c.a,b,c.d,c.c),o,o,o,o)
c.Q=!0}s=c.CW
s=s==null?o:s.a
c.cy=p.cT(a,c.a,b,s,c.d,c.c)
c.at=!0}s=c.cy
s.toString
return s}if(d){if(!c.as){r=p.cP(a,c.a,b,c.d,c.c)
s=r==null
q=s?o:B.a.gA(r).b
c.cx=new A.bl(r,o,q,s?o:B.a.gA(r).c,o)
c.as=!0}s=c.cx
s.toString
return s}if(!c.Q){c.CW=new A.bl(p.bL(a,c.a,b,c.d,c.c),o,o,o,o)
c.Q=!0}s=c.CW
s.toString
return s},
bL(a,b,c,d,e){var s,r,q,p
t.Y.a(b)
s=A.c([],t.P)
for(r=b.length,q=0;q<b.length;b.length===r||(0,A.l)(b),++q){p=this.cW(a,b[q],c,d,e)
if(p==null)return null
B.a.k(s,p)}return s},
cP(a4,a5,a6,a7,a8){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3
t.Y.a(a5)
for(s=A.dm(a7,a8),r=s.length,q=!a7,p=!a8,o=t.P,n=null,m=null,l=null,k=0;k<r;++k){j=s[k]
for(i=A.jG(a7,a8),h=i.length,g=j===B.d,f=!g,e=0;e<h;++e){d=i[e]
if(!A.K(d)||g)c=d===B.h&&f
else c=!0
if(c)continue
b=A.c([],o)
a=5+(A.K(d)?0:2)
c=a5.length
a1=0
for(;;){if(!(a1<a5.length)){a0=!1
break}a2=a5[a1]
a3=this.bo(a4,a2,a6,d,j,!q||p)
if(a3==null){a0=!0
break}B.a.k(b,a3)
a+=a3.e
a5.length===c||(0,A.l)(a5);++a1}if(a0)continue
c=!0
if(m!=null)if(!(a<m))if(a===m){c=A.aG(A.aF(d))
l.toString
c=c<A.aG(A.aF(l))}else c=!1
if(c){l=d
m=a
n=b}}}return n},
cX(b5,b6,b7,b8,b9){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0,b1,b2,b3=this,b4=null
t.Y.a(b6)
if(b6.length<3)return B.d3
s=b3.aL(b5,!1)
for(r=A.dm(b8,b9),q=r.length,p=!b8,o=!b9,n=t.P,m=b5.c,l=b4,k=l,j=k,i=j,h=i,g=h,f=0;f<q;++f){e=r[f]
for(d=A.jJ(b8,b9),c=d.length,b=e===B.d,a=!b,a0=0;a0<c;++a0){a1=d[a0]
if(!A.K(a1)||b)a2=a1===B.h&&a
else a2=!0
if(a2)continue
if(A.nC(a1))if(g==null){g=b3.aL(b5,!0)
a3=g}else a3=g
else a3=s
for(a2=a3.length,a4=0;a4<a3.length;a3.length===a2||(0,A.l)(a3),++a4){a5=a3[a4]
a6=b3.bm(m,a5)
a7=a6+(5+(A.K(a1)?0:2))
a8=A.c([],n)
a6=b6.length
b0=0
for(;;){if(!(b0<b6.length)){a9=!1
break}b1=b6[b0]
b2=b3.bq(b5,b1,b7,a1,e,a5,!p||o)
if(b2==null){a9=!0
break}B.a.k(a8,b2)
a7+=b2.e
b6.length===a6||(0,A.l)(b6);++b0}if(a9)continue
a6=!0
if(j!=null)if(!(a7<j))if(a7===j){a6=A.aG(A.aF(a1))
k.toString
a6=a6<A.aG(A.aF(k))}else a6=!1
if(a6){l=e
k=a1
j=a7
i=a5
h=a8}}}}return new A.bl(h,i,k,l,b4)},
bN(a,b,a0,a1,a2,a3){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c
t.L.a(a1)
for(s=A.dm(a2,a3),r=s.length,q=!a2,p=!a3,o=null,n=null,m=0;m<r;++m){l=s[m]
for(k=A.jJ(a2,a3),j=k.length,i=l===B.d,h=!i,g=0;g<j;++g){f=k[g]
if(!A.K(f)||i)e=f===B.h&&h
else e=!0
if(e)continue
d=this.bq(a,b,a0,f,l,a1,!q||p)
if(d==null)continue
e=A.K(d.b)?0:2
c=5+e+d.e
e=!0
if(o!=null){n.toString
if(c>=n)e=c===n&&A.aG(A.aF(f))<A.aG(A.aF(o.b))}if(e){n=c
o=d}}}return o},
cV(a,b,a0,a1,a2){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c=null
t.Y.a(b)
s=this.aL(a,!0)
for(r=s.length,q=a.c,p=t.P,o=c,n=o,m=n,l=0;l<s.length;s.length===r||(0,A.l)(s),++l){k=s[l]
j=this.bm(q,k)
i=A.c([],p)
g=b.length
f=0
for(;;){if(!(f<b.length)){h=!1
break}e=this.bN(a,b[f],a0,k,a1,a2)
if(e==null){h=!0
break}B.a.k(i,e)
d=A.K(e.b)?0:2
j+=5+d+e.e
b.length===g||(0,A.l)(b);++f}if(h)continue
if(o==null||j<o){o=j
n=k
m=i}}return new A.bl(m,n,c,c,c)},
cT(b2,b3,b4,b5,b6,b7){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0,b1=null
t.Y.a(b3)
t.d7.a(b5)
if(b3.length<3||b5==null)return B.d3
for(s=A.dm(b6,b7),r=s.length,q=!b6,p=!b7,o=t.P,n=t.u,m=b1,l=m,k=l,j=k,i=j,h=0;h<r;++h){g=s[h]
for(f=A.jG(b6,b7),e=f.length,d=g===B.d,c=!d,b=0;b<e;++b){a=f[b]
if(!A.K(a)||d)a0=a===B.h&&c
else a0=!0
if(a0)continue
a1=5+(5+(A.K(a)?0:2))
a2=A.c([],o)
a3=A.c([],n)
for(a4=0,a5=0,a6=0;a6<b3.length;++a6){a0=b3[a6]
a7=this.bo(b2,a0,b4,a,g,!q||p)
if(!(a6<b5.length))return A.d(b5,a6)
a8=b5[a6]
a0=a7==null
a9=a0?0:1+a7.e
b0=1+(5+(A.K(a8.b)?0:2)+a8.e)
if(!a0&&a9<=b0){B.a.k(a2,a7)
B.a.k(a3,!0)
a1+=a9;++a4}else{B.a.k(a2,a8)
B.a.k(a3,!1)
a1+=b0;++a5}}if(a4===0||a5===0)continue
a0=!0
if(m!=null)if(!(a1<m))if(a1===m){a0=A.aG(A.aF(a))
k.toString
a0=a0<A.aG(A.aF(k))}else a0=!1
if(a0){m=a1
l=g
k=a
j=a3
i=a2}}}return new A.bl(i,b1,k,l,j)},
cU(c3,c4,c5,c6,c7){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0,b1,b2,b3,b4,b5,b6,b7,b8,b9,c0,c1=this,c2=null
t.Y.a(c4)
s=c1.aL(c3,!0)
for(r=s.length,q=!c6,p=!c7,o=t.P,n=t.u,m=c3.c,l=c2,k=l,j=k,i=j,h=i,g=h,f=0;f<s.length;s.length===r||(0,A.l)(s),++f){e=s[f]
d=c1.bm(m,e)
c=A.c([],o)
a=c4.length
a0=0
for(;;){if(!(a0<c4.length)){b=!1
break}a1=c1.bN(c3,c4[a0],c5,e,c6,c7)
if(a1==null){b=!0
break}B.a.k(c,a1)
c4.length===a||(0,A.l)(c4);++a0}if(b)continue
for(a=A.dm(c6,c7),a2=a.length,a0=0;a0<a2;++a0){a3=a[a0]
for(a4=A.jJ(c6,c7),a5=a4.length,a6=a3===B.d,a7=!a6,a8=0;a8<a5;++a8){a9=a4[a8]
if(!A.K(a9)||a6)b0=a9===B.h&&a7
else b0=!0
if(b0)continue
b1=d+(5+(5+(A.K(a9)?0:2)))
b2=A.c([],o)
b3=A.c([],n)
for(b4=0,b5=0,b6=0;b6<c4.length;++b6){b0=c4[b6]
b7=c1.bq(c3,b0,c5,a9,a3,e,!q||p)
if(!(b6<c.length))return A.d(c,b6)
b8=c[b6]
b0=b7==null
b9=b0?0:1+b7.e
c0=1+(5+(A.K(b8.b)?0:2)+b8.e)
if(!b0&&b9<=c0){B.a.k(b2,b7)
B.a.k(b3,!0)
b1+=b9;++b4}else{B.a.k(b2,b8)
B.a.k(b3,!1)
b1+=c0;++b5}}if(b4===0||b5===0)continue
b0=!0
if(l!=null)if(!(b1<l))if(b1===l){b0=A.aG(A.aF(a9))
j.toString
b0=b0<A.aG(A.aF(j))}else b0=!1
if(b0){l=b1
k=a3
j=a9
i=b3
h=e
g=b2}}}}return new A.bl(g,h,j,k,i)},
cW(a,b,a0,a1,a2){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c
for(s=A.dm(a1,a2),r=s.length,q=!a1,p=!a2,o=null,n=null,m=0;m<r;++m){l=s[m]
for(k=A.jG(a1,a2),j=k.length,i=l===B.d,h=!i,g=0;g<j;++g){f=k[g]
if(!A.K(f)||i)e=f===B.h&&h
else e=!0
if(e)continue
d=this.bo(a,b,a0,f,l,!q||p)
if(d==null)continue
e=A.K(d.b)?0:2
c=5+e+d.e
e=!0
if(o!=null){n.toString
if(c>=n)e=c===n&&A.aG(A.aF(f))<A.aG(A.aF(o.b))}if(e){n=c
o=d}}}return o},
aK(a,b,c,d,e,a0,a1,a2){var s,r,q,p,o,n,m,l,k,j,i,h,g,f=c.a
if(f==null||f.length===0)throw A.b(B.tD)
s=a.c
r=b===A.ad(s)
q=e?B.N:B.M
p=f.length
o=new A.ag(A.c([],t.t))
A.ev(o,a,q,p-1,r,B.d)
p=a.e
if(p!=null)o.h(A.W(s,p),A.A(s))
if(!r)o.h(A.W(s,b),A.A(s))
if(e){o.h(d?1:0,1)
o.h(a0?1:0,1)
o.h(a2?1:0,1)
if(d)A.le(o,c,a1)
if(a2){n=c.b
if(n==null)throw A.b(B.to)
A.bH(o,s,n)}}for(s=!d,p=a.a,m=a.b,l=null,k=0;k<f.length;++k,l=h){j=f[k]
i=a0&&k>0
h=j.a
if(i){l.toString
A.la(o,h,l)}else A.hD(o,h,p,m,e)
if(a1){g=A.l3(c,k,!0)
o.h(g?0:1,1)
if(!g){i=j.b
o.h(i.a,5)
if(!A.K(i))o.h(j.c.a,2)}}else if(s){i=j.b
o.h(i.a,5)
if(!A.K(i))o.h(j.c.a,2)}o.eT(j.e)}return o.gv(0)},
bo(a,b,c,d,e,f){var s,r,q=this.b,p=q==null,o=p?null:q.e.l(0,b)
if(!p&&o!=null&&q.b===c){s=new A.dQ([o,d.a,e.a,f])
p=q.f
if(p.a5(s))return p.l(0,s)
r=this.bQ(a,b,c,d,e,f)
p.n(0,s,r)
return r}return this.bQ(a,b,c,d,e,f)},
bQ(a,b,c,d,e,f){var s,r,q,p,o,n,m,l=null
if(!(!A.K(d)||e===B.d))return l
s=b.a
p=b.c
o=e.a
if(!(o<p.length))return A.d(p,o)
r=p[o]
q=new A.ag(A.c([],t.t))
try{p=A.aI(e,s.c,s.d)
o=this.b
o=o==null?l:o.c
this.aO(q,r,a.c,d,c,!0,f,p,o!==!1)}catch(n){if(A.aE(n) instanceof A.aU)return l
else throw n}m=J.bm(q)
if(m===0)return l
return new A.co(s,d,e,r,m)},
bq(a,b,c,d,e,f,g){var s,r,q,p,o
t.L.a(f)
s=this.b
r=s==null
q=r?null:s.e.l(0,b)
if(!r&&q!=null&&s.b===c){p=new A.dS([q,d.a,e.a,g,A.bv(f,0,null)])
r=s.r
if(r.a5(p))return r.l(0,p)
o=this.bR(a,b,c,d,e,f,g)
r.n(0,p,o)
return o}return this.bR(a,b,c,d,e,f,g)},
bR(a,b,c,d,e,f,g){var s,r,q,p,o,n,m
t.L.a(f)
if(!(!A.K(d)||e===B.d))return null
s=b.a
p=b.c
o=e.a
if(!(o<p.length))return A.d(p,o)
r=p[o]
q=new A.ag(A.c([],t.t))
try{this.co(q,r,d,f,c,g,A.aI(e,s.c,s.d))}catch(n){if(A.aE(n) instanceof A.aU)return null
else throw n}m=J.bm(q)
if(m===0)return null
return new A.co(s,d,e,r,m)},
e5(a,b,c,d,e,f,g,h){var s,r,q,p
t.L.a(b)
s=new A.ag(A.c([],t.t))
try{this.aO(s,b,a.c,c,d,!0,f,g,h)}catch(r){if(A.aE(r) instanceof A.aU)return null
else throw r}q=J.bm(s)
if(q===0)return null
p=s
p.am()
return new A.iS(new Uint8Array(A.aD(p.a)),q)},
cm(a,b,c,d,e,f,g,h){var s,r,q,p,o,n,m,l,k,j=null
t.L.a(c)
if(h&&A.K(e)&&f!==B.d)return j
if(e===B.h&&f!==B.d)return j
s=A.c([],t.t)
r=new A.ag(s)
q=a.c
p=g===A.ad(q)
o=h?B.Z:B.ah
A.ev(r,a,o,e.a,p,f)
n=a.e
if(n!=null)r.h(A.W(q,n),A.A(q))
if(!p)r.h(A.W(q,g),A.A(q))
A.hD(r,b,a.a,a.b,h)
r.eP(d.a,d.b)
r.am()
m=new Uint8Array(A.aD(s))
s=A.aF(e)
l=A.jC(c,e,g)
k=A.kE(c,e,g)
q=A.O(q)?"dynamic":"fixed"
return A.f7(B.r,g,0,k,b.d,!0,b.c,b.a,b.b,m.length,0,3,o.b,j,l,s,q,m,0,B.r,f,"",n,j)},
aN(a,b,c,d,e,f,g,a0){var s,r,q,p,o,n,m,l,k,j,i,h=null
t.L.a(b)
if(f)r=d!==B.d||!A.K(c)
else r=!1
if(r)return h
if(c===B.h&&d!==B.d)return h
q=A.kF(c)&&e===A.ad(a.c)
s=new A.ag(A.c([],t.t))
p=f?B.L:B.Y
A.ev(s,a,p,c.a,q,d)
r=a.e
if(r!=null){o=a.c
s.h(A.W(o,r),A.A(o))}n=J.bm(s)
try{this.ec(s,b,a.c,c,e,g,A.aI(d,a.a,a.b),a0)}catch(m){if(A.aE(m) instanceof A.aU)return h
else throw m}if(J.bm(s)===n)return h
o=s
o.am()
l=new Uint8Array(A.aD(o.a))
o=A.aF(c)
k=A.jC(b,c,e)
j=A.kE(b,c,e)
i=A.O(a.c)?"dynamic":"fixed"
return A.f7(B.r,e,0,j,h,!1,h,h,h,l.length,0,3,p.b,h,k,o,i,l,0,B.r,d,"",r,h)},
bY(a,b,c,d,e,f,a0,a1){var s,r,q,p,o,n,m,l=a1?A.ad(d):A.bF(d,a.i(A.A(d)),!0),k=A.jF(a,b,c,a0),j=k.c,i=k.d,h=A.fP(this.b8(a,j,i,d,e,f,a1,l),j,i,f),g=A.N(b*c,l,!1,t.S)
for(s=k.b,r=k.a,q=0;q<i;++q){p=q*j
o=(s+q)*b+r
for(n=0;n<j;++n){m=p+n
if(!(m>=0&&m<h.length))return A.d(h,m)
B.a.n(g,o+n,h[m])}}return g},
bZ(b3,b4,b5,b6,b7,b8,b9){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0=null,b1=b8?A.ad(b6):A.bF(b6,b3.i(A.A(b6)),!0),b2=b9+1
if(b2>32)throw A.b(B.v8)
s=b7&&b3.i(1)!==0
r=b7&&b3.i(1)!==0
q=b7&&b3.i(1)!==0
if(s){p=b3.i(5)
o=p===31
n=A.kA(o?b3.i(5):p)
m=A.K(n)?B.d:A.l6(b3.i(2))
l=n}else{m=b0
l=m
o=!1}k=q?A.aH(b3,b6):b0
j=A.N(b4*b5,b1,!1,t.S)
for(i=k==null,h=!s,g=b0,f=0;f<b2;++f,g=a0){if(r&&f>0){e=g.a
d=b3.O()
e+=(d&1)===0?B.b.t(d,2):-B.b.t(d+1,2)
c=g.b
d=b3.O()
c+=(d&1)===0?B.b.t(d,2):-B.b.t(d+1,2)
b=g.c
d=b3.O()
b+=(d&1)===0?B.b.t(d,2):-B.b.t(d+1,2)
a=g.d
d=b3.O()
a+=(d&1)===0?B.b.t(d,2):-B.b.t(d+1,2)
a0=new A.C(e,c,b,a)
if(e<0||c<0||b<=0||a<=0||e+b>b4||c+a>b5)A.k(B.vc)}else a0=A.jF(b3,b4,b5,b7)
a1=o?b3.i(1)!==0:h
if(a1){e=b3.i(5)
if(e>=16)A.k(A.ar("Unknown MCOimg v3 algorithm "+e))
if(!(e<16))return A.d(B.af,e)
a2=B.af[e]}else{l.toString
a2=l}if(a1)if(A.K(a2))a3=B.d
else{e=b3.i(2)
if(e>=4)A.k(A.ar("Unknown MCOimg v3 scan "+e))
if(!(e<4))return A.d(B.F,e)
e=B.F[e]
a3=e}else{m.toString
a3=m}e=a0.c
c=a0.d
a4=A.fP(i?this.b8(b3,e,c,b6,a2,a3,b8,b1):this.d7(b3,e,c,a2,a3,k,b1),e,c,a3)
for(b=a0.b,a=a0.a,a5=0;a5<c;++a5){a6=a5*e
a7=(b+a5)*b4+a
for(a8=0;a8<e;++a8){a9=a6+a8
if(!(a9>=0&&a9<a4.length))return A.d(a4,a9)
B.a.n(j,a7+a8,a4[a9])}}}return j},
d9(a,b,c,d,a0,a1){var s,r,q,p,o,n,m,l,k,j,i,h=a0?A.ad(d):A.bF(d,a.i(A.A(d)),!0),g=A.aH(a,d),f=A.a6(g.length),e=a1+(a.i(1)<<5>>>0)+1
if(e>64)throw A.b(B.uu)
s=A.N(b*c,h,!1,t.S)
for(r=0;r<e;++r){q=A.jF(a,b,c,!0)
p=a.i(f)
if(p>=g.length)throw A.b(B.uE)
for(o=q.d,n=q.c,m=q.b,l=q.a,k=0;k<o;++k){j=(m+k)*b+l
for(i=0;i<n;++i){if(!(p<g.length))return A.d(g,p)
B.a.n(s,j+i,g[p])}}}return s},
aO(a,b,c,d,e,f,a0,a1,a2){var s,r,q,p,o,n,m,l,k,j,i,h,g=this
t.L.a(b)
switch(d.a){case 0:for(s=b.length,r=0;r<b.length;b.length===s||(0,A.l)(b),++r)a.h(A.W(c,b[r]),A.A(c))
break
case 1:g.al(a,b,c,a2,!1,new A.hq())
break
case 2:g.al(a,b,c,a2,!1,new A.hr(g))
break
case 14:g.al(a,b,c,a2,!1,new A.hs(g))
break
case 6:g.al(a,b,c,a2,!1,new A.ht(g,a0))
break
case 7:if(a1>0){s=b.length
s=a1!==s&&B.b.a0(s,a1)!==0}else s=!0
if(s)throw A.b(B.ci)
g.al(a,b,c,a2,!1,new A.hu(a1,b))
break
case 8:g.bs(a,b,c,a2,!0,e,new A.hv())
break
case 9:g.bt(a,b,c,a2,a2,a2,!0,e,A.qB())
break
case 10:if(c===B.a5||c===B.a3||c===B.a4){A.hm(a,b,A.A(c))
break}if(A.O(c)){A.hm(a,A.kM(c,b),A.A(c))
break}throw A.b(B.t7)
case 13:g.bs(a,b,c,a2,!0,e,new A.hw(a1))
break
case 11:g.bs(a,b,c,a2,!0,e,new A.hx(a1))
break
case 12:if(c===B.a5||c===B.a3||c===B.a4){A.hz(a,b,a1,A.A(c),!0)
break}if(A.O(c)){A.hz(a,A.kM(c,b),a1,A.A(c),!1)
break}throw A.b(B.ta)
case 15:if(!f)if(e!==A.ad(c))a.h(A.W(c,e),A.A(c))
q=g.aM(b,e)
p=q.b
s=J.v(p)
if(s.gK(p))throw A.b(B.rK)
o=q.a
n=J.v(o)
if(n.gK(o))throw A.b(B.tz)
A.bH(a,c,o)
m=A.eu(o)
l=A.a6(n.gm(o))
a.a9(s.gm(p))
for(s=s.gD(p),k=0;s.p();){n=s.gu()
j=n.a
a.a9(j-k)
i=m.l(0,n.b)
i.toString
a.h(i,l)
n=n.c
a.a9(n)
k=j+n}break
case 3:if(!f)if(e!==A.ad(c))a.h(A.W(c,e),A.A(c))
q=g.aM(b,e)
p=q.b
s=J.v(p)
if(s.gK(p))throw A.b(B.rQ)
o=q.a
n=J.v(o)
if(n.gK(o))throw A.b(B.rM)
A.bH(a,c,o)
m=A.eu(o)
l=A.a6(n.gm(o))
a.ag(s.gm(p)-1,b.length-1)
for(s=s.gD(p),k=0;s.p();){n=s.gu()
j=n.a
a.ag(j-k,b.length-k-1)
i=m.l(0,n.b)
i.toString
a.h(i,l)
n=n.c
a.ag(n-1,b.length-j-1)
k=j+n}break
case 4:h=A.kD(b,e)
if(h==null)throw A.b(B.rR)
if(!f)if(e!==A.ad(c))a.h(A.W(c,e),A.A(c))
a.h(A.W(c,h),A.A(c))
for(s=b.length,r=0;r<b.length;b.length===s||(0,A.l)(b),++r)a.h(b[r]===h?1:0,1)
break
case 5:g.al(a,b,c,a2,!1,new A.hy(a1))
break}},
ec(a,b,c,d,e,f,g,h){return this.aO(a,b,c,d,e,!1,f,g,h)},
co(a,a0,a1,a2,a3,a4,a5){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c=this,b=t.L
b.a(a0)
b.a(a2)
if(a0.length===0)throw A.b(B.rO)
s=c.c5(a2)
r=A.a6(J.J(a2))
q=new A.hp(c,a0,a2)
switch(a1.a){case 1:for(b=a0.length,p=0;p<a0.length;a0.length===b||(0,A.l)(a0),++p){o=s.l(0,a0[p])
o.toString
a.h(o,r)}break
case 14:for(b=J.ao(c.aH(a0));b.p();){o=b.gu()
n=s.l(0,o.a)
n.toString
a.h(n,r)
a.a9(o.b)}break
case 2:for(b=J.ao(c.aH(a0)),m=0;b.p();){o=b.gu()
n=s.l(0,o.a)
n.toString
a.h(n,r)
o=o.b
a.ag(o-1,a0.length-m-1)
m+=o}break
case 15:if(B.a.ct(a0,new A.hn(a3)))throw A.b(B.rU)
l=c.aM(a0,a3).b
b=J.v(l)
if(b.gK(l))throw A.b(B.ty)
a.a9(b.gm(l))
for(b=b.gD(l),k=0;b.p();){o=b.gu()
j=s.l(0,o.b)
if(j==null)throw A.b(B.tt)
n=o.a
a.a9(n-k)
a.h(j,r)
o=o.c
a.a9(o)
k=n+o}break
case 3:if(B.a.ct(a0,new A.ho(a3)))throw A.b(B.tx)
l=c.aM(a0,a3).b
b=J.v(l)
if(b.gK(l))throw A.b(B.t9)
a.ag(b.gm(l)-1,a0.length-1)
for(b=b.gD(l),k=0;b.p();){o=b.gu()
j=s.l(0,o.b)
if(j==null)throw A.b(B.tv)
n=o.a
a.ag(n-k,a0.length-k-1)
a.h(j,r)
o=o.c
a.ag(o-1,a0.length-n-1)
k=n+o}break
case 6:i=q.$0()
h=a4?c.bg(b.a(i),r).a:c.bP(i,r)
A.ld(a,h,r,J.J(i))
break
case 7:if(a5>0){b=a0.length
b=a5!==b&&B.b.a0(b,a5)!==0}else b=!0
if(b)throw A.b(B.ci)
A.bs(a,q.$0(),a5,0,0,a5,B.b.T(a0.length,a5),r)
break
case 8:i=q.$0()
for(b=J.v(i),g=0;g<r;++g){f=A.jz(i,g)
if(2+A.jH(f,b.gm(i))<1+b.gm(i)){a.h(1,1)
o=b.gA(i)
if(typeof o!=="number")return o.ai()
a.h(B.f.I(o,g)&1,1)
A.jO(a,f,b.gm(i))}else{a.h(0,1)
for(o=b.gD(i);o.p();)a.h(B.b.I(o.gu(),g)&1,1)}}break
case 9:A.hm(a,q.$0(),r)
break
case 13:A.lf(a,q.$0(),a5,r)
break
case 11:A.hz(a,q.$0(),a5,r,!1)
break
case 4:e=A.kD(a0,a3)
if(e==null)throw A.b(B.rT)
d=s.l(0,e)
if(d==null)throw A.b(B.rC)
a.h(d,r)
for(b=a0.length,p=0;p<a0.length;a0.length===b||(0,A.l)(a0),++p)a.h(a0[p]===e?1:0,1)
break
case 5:A.lg(a,q.$0(),a5,r)
break
default:throw A.b(B.rW)}},
b8(b1,b2,b3,b4,b5,b6,b7,b8){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0=b2*b3
switch(b5.a){case 0:s=J.cy(b0,t.S)
for(r=0;r<b0;++r){q=b1.i(A.A(b4))
if(A.O(b4)){p=A.bq(b4)
o=p.length
if(q>=o)A.k(A.ar("Dynamic palette color id out of range: "+q))
if(!(q<o))return A.d(p,q)
q=p[q]}A.cF(q,b4,!0)
s[r]=q}return s
case 1:n=A.aH(b1,b4)
return A.nc(b0,new A.fz(b1,A.a6(n.length),n),t.S)
case 14:n=A.aH(b1,b4)
m=A.a6(n.length)
l=A.c([],t.t)
for(o=t.S;l.length<b0;){k=b1.i(m)
if(k>=n.length)throw A.b(B.un)
j=b1.ae()
if(j<=0||l.length+j>b0)throw A.b(B.u7)
if(!(k<n.length))return A.d(n,k)
B.a.C(l,A.N(j,n[k],!1,o))}return l
case 2:n=A.aH(b1,b4)
m=A.a6(n.length)
l=A.c([],t.t)
for(o=t.S;l.length<b0;){k=b1.i(m)
if(k>=n.length)throw A.b(B.vD)
i=b1.af(b0-l.length-1)
if(!(k<n.length))return A.d(n,k)
B.a.C(l,A.N(i+1,n[k],!1,o))}return l
case 6:n=A.aH(b1,b4)
m=A.a6(n.length)
l=A.c([],t.t)
while(l.length<b0){o=b1.i(1)
i=l.length
h=b0-i
if(o!==0){if(i===0||h<3)throw A.b(B.ag)
g=b1.N(i-1)+1
j=b1.N(h-3)+3
o=l.length
if(g>o||o+j>b0)throw A.b(B.ag)
for(f=0;f<j;++f){o=l.length
i=o-g
if(!(i>=0))return A.d(l,i)
B.a.k(l,l[i])}}else{j=b1.N(h-1)+1
if(l.length+j>b0)throw A.b(B.cr)
for(f=0;f<j;++f){k=b1.i(m)
if(k>=n.length)throw A.b(B.vg)
B.a.k(l,n[k])}}}return l
case 7:if(b6!==B.d)throw A.b(B.aS)
n=A.aH(b1,b4)
l=A.N(b0,B.a.gA(n),!1,t.S)
A.br(b1,l,b2,0,0,b2,b3,n,A.a6(n.length))
return l
case 8:n=A.aH(b1,b4)
m=A.a6(n.length)
e=A.N(b0,0,!1,t.S)
for(d=0;d<m;++d){if(b1.i(1)===0){for(f=0;f<b0;++f)B.a.n(e,f,(e[f]|B.b.F(b1.i(1),d))>>>0)
continue}c=b1.i(1)
for(b=0;b<b0;b=a){j=b1.N(b0-b-1)+1
a=b+j
if(a>b0)throw A.b(B.cw)
if(c!==0)for(f=0;f<j;++f){o=b+f
if(!(o>=0&&o<b0))return A.d(e,o)
B.a.n(e,o,(e[o]|B.b.F(1,d))>>>0)}c=(c^1)>>>0}}o=A.q(e)
i=o.j("r<1,e>")
o=A.n(new A.r(e,o.j("e(1)").a(new A.fA(n)),i),i.j("p.E"))
o.$flags=1
return o
case 9:return A.fv(b1,b0,A.aH(b1,b4))
case 10:if(b4===B.a5||b4===B.a3||b4===B.a4){a0=A.L(b4)
s=J.cy(a0,t.S)
for(a1=0;a1<a0;++a1)s[a1]=a1
return A.fv(b1,b0,s)}if(A.O(b4))return A.fv(b1,b0,A.kL(b4))
throw A.b(B.u6)
case 13:n=A.aH(b1,b4)
m=A.a6(n.length)
e=A.kZ(b1,b0,A.aI(b6,b2,b3),m,n.length-1)
o=A.q(e)
i=o.j("r<1,e>")
o=A.n(new A.r(e,o.j("e(1)").a(new A.fB(n)),i),i.j("p.E"))
o.$flags=1
return o
case 11:n=A.aH(b1,b4)
m=A.a6(n.length)
e=A.h5(b1,b0,A.aI(b6,b2,b3),m,!1,n.length-1)
o=A.q(e)
i=o.j("r<1,e>")
o=A.n(new A.r(e,o.j("e(1)").a(new A.fC(n)),i),i.j("p.E"))
o.$flags=1
return o
case 12:if(b4===B.a5||b4===B.a3||b4===B.a4)return A.h5(b1,b0,A.aI(b6,b2,b3),A.A(b4),!0,A.L(b4)-1)
if(A.O(b4)){a2=A.h5(b1,b0,A.aI(b6,b2,b3),A.A(b4),!1,A.L(b4)-1)
o=A.q(a2)
i=o.j("r<1,e>")
o=A.n(new A.r(a2,o.j("e(1)").a(new A.fD(A.kL(b4))),i),i.j("p.E"))
o.$flags=1
return o}throw A.b(B.vt)
case 15:if(b8==null)a3=b7?A.ad(b4):A.bF(b4,b1.i(A.A(b4)),!0)
else a3=b8
n=A.aH(b1,b4)
if(B.a.V(n,a3))throw A.b(B.vz)
m=A.a6(n.length)
l=A.N(b0,a3,!1,t.S)
a4=b1.ae()
if(a4<=0||a4>b0)throw A.b(B.uT)
for(a5=0,f=0;f<a4;++f){a6=b1.ae()
if(a6>b0-a5)throw A.b(B.vv)
a5+=a6
if(a5>=b0)throw A.b(B.uU)
k=b1.i(m)
if(k>=n.length)throw A.b(B.tG)
j=b1.ae()
if(j<=0||a5+j>b0)throw A.b(B.tW)
for(a7=0;a7<j;++a7){if(!(k<n.length))return A.d(n,k)
B.a.n(l,a5+a7,n[k])}a5+=j}return l
case 3:if(b8==null)a3=b7?A.ad(b4):A.bF(b4,b1.i(A.A(b4)),!0)
else a3=b8
n=A.aH(b1,b4)
if(B.a.V(n,a3))throw A.b(B.uD)
m=A.a6(n.length)
l=A.N(b0,a3,!1,t.S)
a4=b1.af(b0-1)+1
for(a5=0,f=0;f<a4;++f){if(a5>=b0)throw A.b(B.uQ)
a5+=b1.af(b0-a5-1)
k=b1.i(m)
if(k>=n.length)throw A.b(B.tM)
j=b1.af(b0-a5-1)+1
for(a7=0;a7<j;++a7){if(!(k<n.length))return A.d(n,k)
B.a.n(l,a5+a7,n[k])}a5+=j}return l
case 4:if(b8==null)a3=b7?A.ad(b4):A.bF(b4,b1.i(A.A(b4)),!0)
else a3=b8
a8=A.bF(b4,b1.i(A.A(b4)),!0)
s=J.cy(b0,t.S)
for(a9=0;a9<b0;++a9)s[a9]=b1.i(1)!==0?a8:a3
return s
case 5:n=A.aH(b1,b4)
m=A.a6(n.length)
e=A.l1(b1,b0,A.aI(b6,b2,b3),m)
o=A.q(e)
i=o.j("r<1,e>")
o=A.n(new A.r(e,o.j("e(1)").a(new A.fE(n)),i),i.j("p.E"))
o.$flags=1
return o}},
bX(a,b,c,d,e,f,g){return this.b8(a,b,c,d,e,f,g,null)},
d7(a6,a7,a8,a9,b0,b1,b2){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5
t.L.a(b1)
s=a7*a8
r=A.a6(b1.length)
q=new A.fx(b1)
switch(a9.a){case 1:p=J.cy(s,t.S)
for(o=0;o<s;++o)p[o]=a6.i(r)
return q.$1(p)
case 14:n=A.c([],t.t)
for(m=t.S;n.length<s;){l=a6.i(r)
if(l>=b1.length)throw A.b(B.v3)
k=a6.ae()
if(k<=0||n.length+k>s)throw A.b(B.uW)
if(!(l<b1.length))return A.d(b1,l)
B.a.C(n,A.N(k,b1[l],!1,m))}return n
case 2:n=A.c([],t.t)
for(m=t.S;n.length<s;){l=a6.i(r)
if(l>=b1.length)throw A.b(B.us)
j=a6.af(s-n.length-1)
if(!(l<b1.length))return A.d(b1,l)
B.a.C(n,A.N(j+1,b1[l],!1,m))}return n
case 15:i=a6.ae()
if(i<=0||i>s)throw A.b(B.uG)
n=A.N(s,b2,!1,t.S)
for(h=0,g=0;g<i;++g){f=a6.ae()
if(f>s-h)throw A.b(B.vU)
h+=f
if(h>=s)throw A.b(B.uH)
l=a6.i(r)
m=b1.length
if(l<m){if(!(l<m))return A.d(b1,l)
m=b1[l]===b2}else m=!0
if(m)throw A.b(B.up)
k=a6.ae()
if(k<=0||h+k>s)throw A.b(B.uC)
for(e=0;e<k;++e){if(!(l<b1.length))return A.d(b1,l)
B.a.n(n,h+e,b1[l])}h+=k}return n
case 3:i=a6.af(s-1)+1
n=A.N(s,b2,!1,t.S)
for(h=0,g=0;g<i;++g){if(h>=s)throw A.b(B.vM)
h+=a6.af(s-h-1)
l=a6.i(r)
if(l>=b1.length)throw A.b(B.uv)
if(b1[l]===b2)throw A.b(B.vN)
k=a6.af(s-h-1)+1
for(e=0;e<k;++e){if(!(l<b1.length))return A.d(b1,l)
B.a.n(n,h+e,b1[l])}h+=k}return n
case 6:n=A.c([],t.t)
while(n.length<s){m=a6.i(1)
j=n.length
d=s-j
if(m!==0){if(j===0||d<3)throw A.b(B.ag)
c=a6.N(j-1)+1
k=a6.N(d-3)+3
m=n.length
if(c>m||m+k>s)throw A.b(B.ag)
for(g=0;g<k;++g){m=n.length
j=m-c
if(!(j>=0))return A.d(n,j)
B.a.k(n,n[j])}}else{k=a6.N(d-1)+1
if(n.length+k>s)throw A.b(B.cr)
for(g=0;g<k;++g){l=a6.i(r)
if(l>=b1.length)throw A.b(B.vL)
B.a.k(n,b1[l])}}}return n
case 7:if(b0!==B.d)throw A.b(B.aS)
n=A.N(s,B.a.gA(b1),!1,t.S)
A.br(a6,n,a7,0,0,a7,a8,b1,r)
return n
case 8:b=A.N(s,0,!1,t.S)
for(a=0;a<r;++a){if(a6.i(1)===0){for(g=0;g<s;++g)B.a.n(b,g,(b[g]|B.b.F(a6.i(1),a))>>>0)
continue}a0=a6.i(1)
for(a1=0;a1<s;a1=a2){k=a6.N(s-a1-1)+1
a2=a1+k
if(a2>s)throw A.b(B.cw)
if(a0!==0)for(g=0;g<k;++g){m=a1+g
if(!(m>=0&&m<s))return A.d(b,m)
B.a.n(b,m,(b[m]|B.b.F(1,a))>>>0)}a0=(a0^1)>>>0}}return q.$1(b)
case 9:return A.fv(a6,s,b1)
case 13:return q.$1(A.kZ(a6,s,A.aI(b0,a7,a8),r,b1.length-1))
case 11:return q.$1(A.h5(a6,s,A.aI(b0,a7,a8),r,!1,b1.length-1))
case 4:a3=a6.i(r)
if(a3>=b1.length)throw A.b(B.uV)
a4=b1[a3]
if(a4===b2)throw A.b(B.v6)
p=J.cy(s,t.S)
for(a5=0;a5<s;++a5)p[a5]=a6.i(1)!==0?a4:b2
return p
case 5:return q.$1(A.l1(a6,s,A.aI(b0,a7,a8),r))
default:throw A.b(B.v9)}},
bg(a,b){var s
t.L.a(a)
s=A.nI(a,b)
return this.a.a.a7(s,new A.h0(a,b))},
bP(a,b){var s,r,q,p,o
t.L.a(a)
s=this.bg(a,b)
r=J.v(a)
if(r.gm(a)>1024)return s.a
if(!s.c){s.sez(A.np(a,b))
q=s.d
s.e=q==null?null:A.kS(q,b,r.gm(a))
s.c=!0}p=s.d
o=s.e
if(p!=null&&o!=null&&o<s.b&&!A.nJ(p,s.a))return p
return s.a},
c5(a){var s
t.L.a(a)
s=A.bv(a,0,null)
return this.d.a7(s,new A.fQ(a))},
c6(a,b){var s,r=t.L
r.a(a)
r.a(b)
s=A.bv(b,0,null)
return this.e.a7(new A.bT(a,s),new A.fZ(this,b,a))},
aH(a){t.L.a(a)
return this.f.a7(a,new A.fs(a))},
aM(a,b){t.L.a(a)
return this.r.a7(new A.bT(a,b),new A.hh(a,b))},
bt(a,b,c,d,e,a0,a1,a2,a3){var s,r,q,p,o,n,m,l,k,j,i,h,g,f=t.L
f.a(b)
t.a_.a(a3)
q=this.bf(b,c,d,e,a0,a1,a2)
for(p=q.length,o=t.t,n=null,m=0;m<q.length;q.length===p||(0,A.l)(q),++m){s=q[m]
r=null
try{l=f.a(s)
k=A.a6(J.J(l))
j=this.c6(b,l)
i=A.c([],o)
h=new A.ag(i)
A.bH(h,c,l)
a3.$3(h,j,k)
r=new A.iU(l,j,k,i.length*8+h.c)}catch(g){if(A.aE(g) instanceof A.aU)continue
else throw g}if(n==null||r.d<n.d)n=r}if(n==null)throw A.b(B.ch)
A.bH(a,c,n.a)
a3.$3(a,n.b,n.c)},
al(a,b,c,d,e,f){return this.bt(a,b,c,!1,!1,d,e,null,f)},
bs(a,b,c,d,e,f,g){return this.bt(a,b,c,!1,!1,d,e,f,g)},
bf(a,b,c,d,e,f,g){var s,r,q,p,o,n,m,l,k,j,i
t.L.a(a)
s=new A.dU([a,b,f,e,c,d,g])
r=this.c.l(0,s)
if(r!=null)return r
q=A.c([],t.q)
p=new A.fV(A.a4(t.N),q)
o=A.jB(a)
p.$1(o)
if(f&&g!=null&&B.a.V(o,g)){n=A.c([g],t.t)
m=A.q(o)
B.a.C(n,new A.a3(o,m.j("x(1)").a(new A.fW(g)),m.j("a3<1>")))
p.$1(n)}if(f)p.$1(A.nw(a))
p.$1(A.kV(a,b))
if(f&&e){l=A.l8(a,g)
if(l!=null)p.$1(l)}if(f&&d){k=A.l4(a,b,g)
if(k!=null)p.$1(k)}if(f&&c){j=A.nl(a,b,g)
for(n=j.length,i=0;i<j.length;j.length===n||(0,A.l)(j),++i)p.$1(j[i])}this.c.n(0,s,q)
return q},
dL(a,b,c,d){return this.bf(a,b,!1,!1,c,d,null)},
dV(a0,a1,a2,a3,a4,a5){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b=this,a=null
if(a2===0)return B.c1
s=A.nt(a0,a1)
r=s.length
if(r===0)return B.c1
q=a3&&a0.d.length<=1536&&r<=20
p=q?Math.min(a2,20):a2
r=t.dy
o=A.c([new A.av(s,a,a)],r)
n=a0.d
m=a0.a
l=b.e1(n,m,a1,s,a2)
if(l.length!==0)B.a.k(o,new A.av(l,"split",a))
k=b.e2(n,m,a1,s,a2,2)
if(k.length!==0)B.a.k(o,new A.av(k,"sparse-split",a))
j=b.dD(n,m,a0.b,a1,a2,!a4)
for(m=j.length,i=0;i<j.length;j.length===m||(0,A.l)(j),++i)B.a.k(o,new A.av(j[i],"greedy",a))
h=A.c([],r)
g=A.a4(t.N)
for(r=o.length,i=0;i<o.length;o.length===r||(0,A.l)(o),++i){f=o[i]
e=A.dp(f.a)
m=e.length
if(m===0||m>a2||!A.dn(e))continue
if(g.k(0,b.a4(e)))B.a.k(h,new A.av(e,f.b,a))}r=!1
if(a4)if(h.length!==0)r=q||n.length<=4096
if(r){r=t.da
r=A.n(new A.r(h,t.fW.a(new A.h8()),r),r.j("p.E"))
r.$flags=1
d=b.dH(a0,a1,r,p,q,!0)
for(r=d.length,i=0;i<d.length;d.length===r||(0,A.l)(d),++i){c=d[i]
m=c.a
if(g.k(0,b.a4(m)))B.a.k(h,new A.av(m,"beam",c.c))}}if(a5&&h.length!==0&&n.length<=4096){r=t.da
r=A.n(new A.r(h,t.fW.a(new A.h9()),r),r.j("p.E"))
r.$flags=1
d=b.dG(a0,a1,r,p)
for(r=d.length,i=0;i<d.length;d.length===r||(0,A.l)(d),++i){c=d[i]
n=c.a
if(g.k(0,b.a4(n)))B.a.k(h,new A.av(n,"beam",c.c))}}return h},
dH(c2,c3,c4,c5,c6,c7){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0,b1,b2,b3,b4,b5,b6,b7,b8,b9,c0=this,c1="count"
t.fA.a(c4)
s=t.m
r=A.c([],s)
q=t.N
p=A.a4(q)
for(o=c4.length,n=0;n<c4.length;c4.length===o||(0,A.l)(c4),++n){m=c4[n]
l=J.v(m)
if(l.gK(m)||l.gm(m)>c5||!A.dn(m))continue
k=A.dp(m)
if(!p.k(0,c0.a4(k)))continue
j=c0.ce(c2,c3,k,c6,!0)
if(j!=null)B.a.k(r,new A.aC(k,j,null))}if(r.length===0)return B.c2
B.a.J(r,new A.fL())
i=B.a.gA(r).b
h=c6?10:3
g=c6?8:2
f=c6?10:3
e=c6?1536:null
d=r.length
o=t.S
l=t.V
c=A.X(r,0,A.c0(h,c1,o),l).aY(0)
b=A.c([],s)
a=A.c([],s)
for(a0=t.fy,a1=c2.d,a2=c2.a,a3=e!=null,a4=!1,a5=0;a5<g;a5=b2){a6=A.c([],s)
for(a7=c.length,n=0;n<c.length;c.length===a7||(0,A.l)(c),++n){for(a8=c0.cd(a1,a2,c3,c[n].a,c5,c6),a9=a8.length,b0=0;b0<a8.length;a8.length===a9||(0,A.l)(a8),++b0){m=a8[b0]
if(a3&&d>=e){a4=!0
break}if(!p.k(0,c0.a4(m)))continue;++d
j=c0.ce(c2,c3,m,c6,!0)
if(j==null)continue
b1=new A.aC(m,j,null)
B.a.k(a6,b1)
B.a.k(a,b1)
if(j<i)B.a.k(b,b1)}if(a4)break}if(a6.length===0)break
B.a.J(a6,new A.fM())
a7=new A.bi(a6,0,h,a0)
a7.b2(a6,0,h,l)
c=a7.aY(0)
b2=a5+1
if(a4)break}if(c6){a0=A.n(b,l)
B.a.C(a0,a)
b3=a0}else b3=b
B.a.J(b3,new A.fN())
b4=A.c([],s)
b5=A.a4(q)
b6=c6?32:f
for(q=b3.length,n=0;n<b3.length;b3.length===q||(0,A.l)(b3),++n){b7=b3[n]
if(b5.k(0,c0.a4(b7.a)))B.a.k(b4,b7)
if(b4.length>=b6)break}if(!c6||b4.length===0)return b4
b8=A.c([],s)
for(s=b4.length,n=0;n<b4.length;b4.length===s||(0,A.l)(b4),++n){q=b4[n].a
b9=c0.c1(c2,c3,q,!0)
if(b9!=null)B.a.k(b8,new A.aC(q,b9.a,b9.b))}if(b8.length===0)return A.X(b4,0,A.c0(f,c1,o),l).bG(0,!1)
B.a.J(b8,new A.fO())
return A.X(b8,0,A.c0(f,c1,o),l).bG(0,!1)},
dG(a8,a9,b0,b1){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7=this
t.fA.a(b0)
s=t.m
r=A.c([],s)
q=t.N
p=A.a4(q)
for(o=b0.length,n=0;n<b0.length;b0.length===o||(0,A.l)(b0),++n){m=b0[n]
l=J.v(m)
if(l.gK(m)||l.gm(m)>b1||!A.dn(m))continue
k=A.dp(m)
if(!p.k(0,a7.a4(k)))continue
j=a7.c9(a8,a9,k)
if(j!=null)B.a.k(r,new A.aC(k,j.a,j.b))}if(r.length===0)return B.c2
B.a.J(r,new A.fI())
i=B.a.gA(r).b
o=t.V
h=A.X(r,0,A.c0(3,"count",t.S),o).aY(0)
g=A.c([],s)
for(l=t.fy,f=a8.d,e=a8.a,d=0;d<2;++d){c=A.c([],s)
for(b=h.length,n=0;n<h.length;h.length===b||(0,A.l)(h),++n)for(a=a7.cd(f,e,a9,h[n].a,b1,!1),a0=a.length,a1=0;a1<a.length;a.length===a0||(0,A.l)(a),++a1){m=a[a1]
if(!p.k(0,a7.a4(m)))continue
j=a7.c9(a8,a9,m)
if(j==null)continue
a2=j.a
a3=new A.aC(m,a2,j.b)
B.a.k(c,a3)
if(a2<i)B.a.k(g,a3)}if(c.length===0)break
B.a.J(c,new A.fJ())
b=new A.bi(c,0,3,l)
b.b2(c,0,3,o)
h=b.aY(0)}B.a.J(g,new A.fK())
a4=A.c([],s)
a5=A.a4(q)
for(s=g.length,n=0;n<g.length;g.length===s||(0,A.l)(g),++n){a6=g[n]
if(a5.k(0,a7.a4(a6.a)))B.a.k(a4,a6)
if(a4.length>=3)break}return a4},
c9(a,b,c){var s,r,q,p,o,n=A.iZ(b,A.h3(a,t.G.a(c),!1),!1,!1)
for(s=null,r=0;r<8;++r){q=B.aQ[r].a
if(!q[3])continue
p=this.av(a,b,n,q[0],!1,!0)
if(p.a==null)continue
o=this.aK(a,b,p,q[0],!0,q[1],!1,!0)
if(s==null||o<s)s=o}if(s==null)return null
return new A.f_(B.b.t(s+7,8),n)},
ce(a,b,c,d,e){var s
t.G.a(c)
if(d)return this.dA(a,b,c,!0)
s=this.c1(a,b,c,!0)
return s==null?null:s.a},
c1(a,b,c,d){var s=A.iZ(b,A.h3(a,t.G.a(c),!0),!1,!0),r=this.bM(a,b,s,!0)
if(r==null)return null
return new A.f_(r.a[0],s)},
dA(a,b,c,d){var s,r,q=this,p=A.iZ(b,A.h3(a,t.G.a(c),!0),!0,!0),o=q.av(a,b,p,!1,!1,!1)
if(o.a==null)return null
s=q.aK(a,b,o,!1,!0,!1,!1,!1)
r=q.av(a,b,p,!0,!1,!1)
if(r.a==null)return B.b.t(s+7,8)
return B.f.t(Math.min(s,q.aK(a,b,r,!0,!0,!0,!1,!1))+7,8)},
cd(a6,a7,a8,a9,b0,b1){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5=this
t.L.a(a6)
t.G.a(a9)
s=t.d1
r=A.c([],s)
q=J.v(a9)
if(q.gm(a9)>1)for(p=t._,o=0;o<q.gm(a9)-1;o=n)for(n=o+1,m=n;m<q.gm(a9);++m){l=q.l(a9,o)
k=q.l(a9,m)
j=l.a
i=k.a
h=Math.min(j,i)
g=l.b
f=k.b
e=Math.min(g,f)
i=Math.max(j+l.c,i+k.c)-h
k=Math.max(g+l.d,f+k.d)-e
f=A.c([],p)
for(d=0;d<q.gm(a9);++d)if(d!==o&&d!==m)f.push(q.l(a9,d))
f.push(new A.C(h,e,i,k))
if(!A.dn(f))continue
l=q.l(a9,o)
j=q.l(a9,m)
B.a.k(r,new A.bb(A.dp(f),i*k-l.c*l.d-j.c*j.d))}B.a.J(r,new A.h6())
c=A.c([],s)
if(q.gm(a9)<b0)for(b=0;b<q.gm(a9);++b){a=q.l(a9,b)
for(s=a.c,a0=1;a0<s;++a0)a5.bK(c,a9,b,a,a5.ck(a6,a7,a8,a,a0,!0))
for(s=a.d,a0=1;a0<s;++a0)a5.bK(c,a9,b,a,a5.ck(a6,a7,a8,a,a0,!1))}B.a.J(c,new A.h7())
a1=A.c([],t.I)
a2=A.a4(t.N)
a3=Math.max(1,(b1?32:8)/2|0)
s=t.S
q=t.B
p=A.n(A.X(r,0,A.c0(a3,"count",s),q),q)
B.a.C(p,A.X(c,0,A.c0(a3,"count",s),q))
s=p.length
a4=0
for(;a4<p.length;p.length===s||(0,A.l)(p),++a4){q=p[a4].a
if(a2.k(0,a5.a4(q)))B.a.k(a1,q)}return a1},
bK(a,b,c,d,e){var s,r,q,p
t.ei.a(a)
s=t.G
s.a(b)
s.a(e)
s=e.length
if(s!==2)return
if(0>=s)return A.d(e,0)
r=e[0]
if(1>=s)return A.d(e,1)
s=e[1]
q=d.c*d.d-r.c*r.d-s.c*s.d
if(q<=0)return
s=A.c([],t._)
for(r=J.v(b),p=0;p<r.gm(b);++p)if(p!==c)s.push(r.l(b,p))
B.a.C(s,e)
if(!A.dn(s))return
B.a.k(a,new A.bb(A.dp(s),-q))},
ck(a,b,c,d,e,f){var s,r,q,p,o,n
t.L.a(a)
s=d.a
r=d.b
q=f?new A.C(s,r,e,d.d):new A.C(s,r,d.c,e)
p=d.c
o=d.d
n=f?new A.C(s+e,r,p-e,o):new A.C(s,r+e,p,o-e)
s=t.e
s=A.n(new A.by(A.c([this.a3(a,b,c,q),this.a3(a,b,c,n)],t.a),s),s.j("m.E"))
s.$flags=1
return s},
e1(a,b,c,d,e){var s,r,q
t.L.a(a)
t.G.a(d)
s=A.c([],t._)
for(r=d.length,q=0;q<d.length;d.length===r||(0,A.l)(d),++q){this.cg(a,b,c,d[q],s,e)
if(s.length>e)return B.W}return this.cf(s,d)?B.W:s},
cg(a,b,c,d,e,f){var s,r,q,p,o=this
t.L.a(a)
t.G.a(e)
s=o.bO(o.cR(a,b,c,d),o.cQ(a,b,c,d))
if(s==null){B.a.k(e,d)
return}for(r=s.a,q=r.length,p=0;p<q;++p){o.cg(a,b,c,r[p],e,f)
if(e.length>f)return}},
cR(a,b,c,d){var s,r,q,p,o,n,m,l,k,j,i,h,g=this
t.L.a(a)
for(s=d.b,r=s+d.d,q=d.a,p=d.c,o=t.a,n=t.e,m=n.j("m.E"),l=s,k=null;l<r;++l){if(g.bl(a,b,c,d,l)!==0)continue
j=A.n(new A.by(A.c([g.a3(a,b,c,new A.C(q,s,p,l-s)),g.a3(a,b,c,new A.C(q,l+1,p,r-l-1))],o),n),m)
i=g.aJ(d,j)
if(i!=null)h=k==null||i.b>k.b
else h=!1
if(h)k=i}return k},
cQ(a,b,c,d){var s,r,q,p,o,n,m,l,k,j,i,h,g=this
t.L.a(a)
for(s=d.a,r=s+d.c,q=d.b,p=d.d,o=t.a,n=t.e,m=n.j("m.E"),l=s,k=null;l<r;++l){if(g.bk(a,b,c,d,l)!==0)continue
j=A.n(new A.by(A.c([g.a3(a,b,c,new A.C(s,q,l-s,p)),g.a3(a,b,c,new A.C(l+1,q,r-l-1,p))],o),n),m)
i=g.aJ(d,j)
if(i!=null)h=k==null||i.b>k.b
else h=!1
if(h)k=i}return k},
e2(a,b,c,d,e,f){var s,r,q
t.L.a(a)
t.G.a(d)
s=A.c([],t._)
for(r=d.length,q=0;q<d.length;d.length===r||(0,A.l)(d),++q){this.ci(a,b,c,d[q],s,e,f)
if(s.length>e)return B.W}return this.cf(s,d)?B.W:s},
ci(a,b,c,d,e,f,g){var s,r,q,p,o=this
t.L.a(a)
t.G.a(e)
s=o.bO(o.cZ(a,b,c,d,g),o.cY(a,b,c,d,g))
if(s==null){B.a.k(e,d)
return}for(r=s.a,q=r.length,p=0;p<q;++p){o.ci(a,b,c,r[p],e,f,g)
if(e.length>f)return}},
cZ(a,b,c,d,a0){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e=this
t.L.a(a)
s=d.b
for(r=s+d.d,q=d.a,p=d.c,o=t.a,n=t.e,m=n.j("m.E"),l=s,k=null;l<r;){if(e.bl(a,b,c,d,l)>a0){++l
continue}j=l
for(;;){if(!(j<r&&e.bl(a,b,c,d,j)<=a0))break;++j}i=j-1
h=A.n(new A.by(A.c([e.a3(a,b,c,new A.C(q,s,p,l-s)),e.a3(a,b,c,new A.C(q,l,p,i-l+1)),e.a3(a,b,c,new A.C(q,i+1,p,r-i-1))],o),n),m)
g=e.aJ(d,h)
if(g!=null)f=k==null||g.b>k.b
else f=!1
if(f)k=g
l=j}return k},
cY(a,b,c,d,a0){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e=this
t.L.a(a)
s=d.a
for(r=s+d.c,q=d.b,p=d.d,o=t.a,n=t.e,m=n.j("m.E"),l=s,k=null;l<r;){if(e.bk(a,b,c,d,l)>a0){++l
continue}j=l
for(;;){if(!(j<r&&e.bk(a,b,c,d,j)<=a0))break;++j}i=j-1
h=A.n(new A.by(A.c([e.a3(a,b,c,new A.C(s,q,l-s,p)),e.a3(a,b,c,new A.C(l,q,i-l+1,p)),e.a3(a,b,c,new A.C(i+1,q,r-i-1,p))],o),n),m)
g=e.aJ(d,h)
if(g!=null)f=k==null||g.b>k.b
else f=!1
if(f)k=g
l=j}return k},
aJ(a,b){var s,r,q,p,o
t.G.a(b)
s=b.length
if(s<2)return null
for(r=0,q=0;q<s;++q){p=b[q]
r+=p.c*p.d}o=a.c*a.d-r
if(o<=0)return null
return new A.iX(A.S(b,t.c),o)},
bO(a,b){if(a==null)return b
if(b==null)return a
return a.b>=b.b?a:b},
bl(a,b,c,d,e){var s,r,q,p,o,n
t.L.a(a)
for(s=d.a,r=s+d.c,q=e*b,p=a.length,o=0;s<r;++s){n=q+s
if(!(n>=0&&n<p))return A.d(a,n)
if(a[n]!==c)++o}return o},
bk(a,b,c,d,e){var s,r,q,p,o
t.L.a(a)
for(s=d.b,r=s+d.d,q=a.length,p=0;s<r;++s){o=s*b+e
if(!(o>=0&&o<q))return A.d(a,o)
if(a[o]!==c)++p}return p},
a3(a,b,c,d){var s,r,q,p,o,n,m,l,k,j,i,h
t.L.a(a)
s=d.c
if(s<=0||d.d<=0)return null
r=d.a
q=r+s
p=d.b
o=p+d.d
n=r-1
m=p-1
for(s=a.length,l=o,k=q;p<o;++p)for(j=p*b,i=r;i<q;++i){h=j+i
if(!(h>=0&&h<s))return A.d(a,h)
if(a[h]===c)continue
k=Math.min(k,i)
l=Math.min(l,p)
n=Math.max(n,i)
m=Math.max(m,p)}if(n<k||m<l)return null
return new A.C(k,l,n-k+1,m-l+1)},
cf(a,b){var s,r,q,p,o=t.G
o.a(a)
o.a(b)
o=a.length
s=b.length
if(o!==s)return!1
for(r=0;r<o;++r){q=a[r]
if(!(r<s))return A.d(b,r)
p=b[r]
if(q.a!==p.a||q.b!==p.b||q.c!==p.c||q.d!==p.d)return!1}return!0},
dD(a,b,c,d,e,f){var s,r,q,p
t.L.a(a)
if(e===0)return B.r7
s=A.c([],t.I)
r=A.a4(t.N)
for(q=0;q<6;++q){p=this.dE(a,b,c,d,e,B.qA[q])
if(p.length===0)continue
if(r.k(0,this.a4(p))){B.a.k(s,p)
if(f)break}}return s},
dE(a,b,c,d,e,f){var s,r,q,p,o,n,m,l,k,j
t.L.a(a)
s=A.N(a.length,!1,!1,t.y)
r=A.c([],t._)
for(;;){q=this.dF(a,s,b,c,d,f)
if(q<0)break
p=this.cS(a,s,b,c,d,B.b.a0(q,b),B.b.T(q,b),f)
B.a.k(r,p)
if(r.length>e)return B.W
for(o=p.b,n=o+p.d,m=p.a,l=m+p.c;o<n;++o)for(k=o*b,j=m;j<l;++j)B.a.n(s,k+j,!0)}return A.dp(r)},
dF(a,b,c,d,e,f){var s,r,q,p,o,n,m,l,k,j,i,h,g
t.L.a(a)
t.z.a(b)
s=f.b
r=s>0
q=r?0:d-1
p=r?d:-1
r=f.a
o=r>0
n=o?0:c-1
m=o?c:-1
for(o=a.length,l=b.length,k=q;k!==p;k+=s)for(j=k*c,i=n;i!==m;i+=r){h=j+i
if(!(h>=0&&h<o))return A.d(a,h)
if(a[h]!==e){if(!(h<l))return A.d(b,h)
g=!b[h]}else g=!1
if(g)return h}return-1},
cS(a,b,c,d,e,f,g,h){var s,r,q,p,o,n,m,l,k,j
t.L.a(a)
t.z.a(b)
s=h.a
r=this.c3(a,b,c,e,f,g,s)
for(q=h.c,p=h.b,o=1,n=1,m=1;;++m){l=g+(m-1)*p
if(l<0||l>=d)break
k=this.c3(a,b,c,e,f,l,s)
if(k===0)break
r=Math.min(r,k)
if(this.dJ(r,m,o,n,q)){n=m
o=r}}j=s>0?f:f-o+1
return new A.C(j,p>0?g:g-n+1,o,n)},
c3(a,b,c,d,e,f,g){var s,r,q,p,o,n,m
t.L.a(a)
t.z.a(b)
s=a.length
r=f*c
q=b.length
p=e
o=0
for(;;){if(!(p>=0&&p<c))break
n=r+p
if(!(n>=0&&n<s))return A.d(a,n)
if(a[n]!==d){if(!(n<q))return A.d(b,n)
m=b[n]}else m=!0
if(m)break;++o
p+=g}return o},
dJ(a,b,c,d,e){var s,r=a*b,q=c*d
if(r!==q)return r>q
switch(e){case 1:s=a>c
break
case 2:s=b>d
break
default:s=b>d
break}return s},
a4(a){var s,r,q
t.G.a(a)
s=A.c([],t.s)
for(r=J.ao(a);r.p();){q=r.gu()
B.a.k(s,""+q.a+","+q.b+","+q.c+","+q.d)}return B.a.ad(s,";")},
e0(a,b,c,d,e){var s,r,q,p,o,n,m,l,k,j,i,h,g
t.L.a(a)
s=t.k
r=A.c([],s)
for(q=a.length,p=0;p<c;++p)for(o=p*b,n=0;n<b;){m=o+n
if(!(m>=0&&m<q))return A.d(a,m)
l=a[m]
if(l===d){++n
continue}k=n
for(;;){if(k<b){m=o+k
if(!(m>=0&&m<q))return A.d(a,m)
m=a[m]===l}else m=!1
if(!m)break;++k}B.a.k(r,new A.bc(new A.C(n,p,k-n,1),l))
n=k}j=A.c([],s)
for(n=0;n<b;++n)for(p=0;p<c;){s=p*b+n
if(!(s>=0&&s<q))return A.d(a,s)
l=a[s]
if(l===d){++p
continue}i=p
for(;;){if(i<c){s=i*b+n
if(!(s>=0&&s<q))return A.d(a,s)
s=a[s]===l}else s=!1
if(!s)break;++i}B.a.k(j,new A.bc(new A.C(n,p,1,i-p),l))
p=i}h=this.c7(r,!1)
g=this.c7(j,!0)
s=A.c([],t.dX)
q=h.length
if(q!==0&&q<=e)s.push(h)
q=g.length
if(q!==0&&q<=e)s.push(g)
return s},
c7(a,b){var s,r,q,p,o,n,m,l,k,j,i,h
t.fV.a(a)
s=A.c([],t.k)
r=A.t(t.N,t.S)
for(q=a.length,p=0;p<a.length;a.length===q||(0,A.l)(a),++p){o=a[p]
n=o.a
m=o.b
l=""+m
k=b?""+n.b+":"+n.d+":"+l:""+n.a+":"+n.c+":"+l
j=r.l(0,k)
if(j!=null){if(j>>>0!==j||j>=s.length)return A.d(s,j)
l=s[j].a
if(b?l.a+l.c===n.a:l.b+l.d===n.b){i=l.c
if(b)i+=n.c
h=l.d
h=b?h:h+n.d
B.a.n(s,j,new A.bc(new A.C(l.a,l.b,i,h),m))
continue}}r.n(0,k,s.length)
B.a.k(s,o)}return s}}
A.fH.prototype={
$2(a,b){var s,r=t.U
r.a(a)
r.a(b)
s=B.b.B(a.e,b.e)
if(s!==0)return s
return B.b.B(A.aG(a.c),A.aG(b.c))},
$S:38}
A.fG.prototype={
$1(a){var s,r,q,p,o=this
if(a==null)return
s=o.a
r=s.a
if(r!=null){r=o.d.$2(a,r)
if(typeof r!=="number")return r.aj()
r=r<0}else r=!0
if(r)s.a=a
s=o.e
if(s==null)return
q=A.bv(a.a,0,null)
p=s.l(0,q)
if(p!=null){r=o.d.$2(a,p)
if(typeof r!=="number")return r.aj()
r=r<0}else r=!0
if(r)s.n(0,q,a)},
$S:39}
A.hl.prototype={
$1(a){return t.ft.a(a).b},
$S:42}
A.fp.prototype={
$5$commonBlockHeader$compactGeometry$deltaGeometry$hybridCommonHeader$sharedLocalPalette(a,b,c,d,e){var s,r=this,q=r.b,p=r.c,o=r.d,n=q.av(p,o,r.e,a,d,e)
if(n.a==null)return
s=B.b.t(q.aK(p,o,n,a,b,c,d,e)+7,8)
q=r.a
p=q.a
if(p==null||s<p.a[0])q.a=new A.dT([s,a,b,c,d,e])},
$S:23}
A.he.prototype={
$0(){var s=new A.ag(A.c([],t.t))
A.bH(s,this.a,this.b)
return s.gv(0)},
$S:16}
A.hq.prototype={
$3(a,b,c){var s
for(s=J.ao(t.L.a(b));s.p();)a.h(s.gu(),c)},
$S:2}
A.hr.prototype={
$3(a,b,c){var s,r,q,p
t.L.a(b)
for(s=J.ao(this.a.aH(b)),r=J.v(b),q=0;s.p();){p=s.gu()
a.h(p.a,c)
p=p.b
a.ag(p-1,r.gm(b)-q-1)
q+=p}},
$S:2}
A.hs.prototype={
$3(a,b,c){var s,r
for(s=J.ao(this.a.aH(t.L.a(b)));s.p();){r=s.gu()
a.h(r.a,c)
a.a9(r.b)}},
$S:2}
A.ht.prototype={
$3(a,b,c){var s,r
t.L.a(b)
s=this.a
r=this.b?s.bg(b,c).a:s.bP(b,c)
A.ld(a,r,c,J.J(b))},
$S:2}
A.hu.prototype={
$3(a,b,c){var s=this.a
A.bs(a,t.L.a(b),s,0,0,s,B.b.T(this.b.length,s),c)},
$S:2}
A.hv.prototype={
$3(a,b,c){var s,r,q,p
t.L.a(b)
for(s=J.v(b),r=0;r<c;++r){q=A.jz(b,r)
if(2+A.jH(q,s.gm(b))<1+s.gm(b)){a.h(1,1)
p=s.gA(b)
if(typeof p!=="number")return p.ai()
a.h(B.f.I(p,r)&1,1)
A.jO(a,q,s.gm(b))}else{a.h(0,1)
for(p=s.gD(b);p.p();)a.h(B.b.I(p.gu(),r)&1,1)}}},
$S:2}
A.hw.prototype={
$3(a,b,c){A.lf(a,t.L.a(b),this.a,c)},
$S:2}
A.hx.prototype={
$3(a,b,c){A.hz(a,t.L.a(b),this.a,c,!1)},
$S:2}
A.hy.prototype={
$3(a,b,c){A.lg(a,t.L.a(b),this.a,c)},
$S:2}
A.hp.prototype={
$0(){return this.a.c6(this.b,this.c)},
$S:8}
A.hn.prototype={
$1(a){return A.u(a)===this.a},
$S:4}
A.ho.prototype={
$1(a){return A.u(a)===this.a},
$S:4}
A.fz.prototype={
$1(a){var s=this.a.i(this.b),r=this.c
if(s>=r.length)throw A.b(B.uZ)
return r[s]},
$S:0}
A.fA.prototype={
$1(a){var s,r
A.u(a)
s=this.a
r=s.length
if(a>=r)throw A.b(B.uY)
if(!(a>=0))return A.d(s,a)
return s[a]},
$S:0}
A.fB.prototype={
$1(a){var s,r
A.u(a)
s=this.a
r=s.length
if(a>=r)throw A.b(B.u5)
if(!(a>=0))return A.d(s,a)
return s[a]},
$S:0}
A.fC.prototype={
$1(a){var s,r
A.u(a)
s=this.a
r=s.length
if(a>=r)throw A.b(B.tR)
if(!(a>=0))return A.d(s,a)
return s[a]},
$S:0}
A.fD.prototype={
$1(a){var s
A.u(a)
s=this.a
if(!(a>=0&&a<s.length))return A.d(s,a)
return s[a]},
$S:0}
A.fE.prototype={
$1(a){var s,r
A.u(a)
s=this.a
r=s.length
if(a>=r)throw A.b(B.v4)
if(!(a>=0))return A.d(s,a)
return s[a]},
$S:0}
A.fx.prototype={
$1(a){var s,r
t.L.a(a)
s=A.q(a)
r=s.j("r<1,e>")
s=A.n(new A.r(a,s.j("e(1)").a(new A.fy(this.a)),r),r.j("p.E"))
s.$flags=1
return s},
$S:27}
A.fy.prototype={
$1(a){var s,r
A.u(a)
s=this.a
r=s.length
if(a>=r)throw A.b(B.tZ)
if(!(a>=0))return A.d(s,a)
return s[a]},
$S:0}
A.fU.prototype={
$1(a){return A.u(a)!==this.a},
$S:4}
A.fr.prototype={
$0(){var s,r=this.a
if(r.length===0)return
s=A.n(r,t.S)
B.a.k(this.b,new A.bX(s,0,0))
B.a.bv(r)},
$S:13}
A.h0.prototype={
$0(){var s=this.a,r=this.b,q=A.nn(s,r)
return new A.cT(q,A.kS(q,r,J.J(s)))},
$S:28}
A.h_.prototype={
$1(a){return A.u(a)+1},
$S:0}
A.fm.prototype={
$0(){return A.c([],t.t)},
$S:8}
A.fX.prototype={
$2(a,b){var s,r,q
A.u(a)
A.u(b)
s=this.a
r=s.l(0,b)
r.toString
s=s.l(0,a)
s.toString
q=B.b.B(r,s)
if(q!==0)return q
return B.b.B(a,b)},
$S:1}
A.fQ.prototype={
$0(){return A.eu(this.a)},
$S:7}
A.fZ.prototype={
$0(){var s=this.c,r=A.q(s),q=r.j("r<1,e>")
s=A.n(new A.r(s,r.j("e(1)").a(new A.fY(this.a.c5(this.b))),q),q.j("p.E"))
s.$flags=1
return s},
$S:8}
A.fY.prototype={
$1(a){var s=this.a.l(0,A.u(a))
if(s==null)throw A.b(B.t1)
return s},
$S:0}
A.fs.prototype={
$0(){return A.nq(this.a)},
$S:30}
A.hh.prototype={
$0(){var s,r=this.a,q=this.b,p=A.q(r),o=p.j("a3<1>")
o=A.kw(new A.a3(r,p.j("x(1)").a(new A.hg(q)),o),o.j("m.E"))
s=A.n(o,A.w(o).c)
B.a.cF(s)
return new A.dN(s,A.nr(r,q))},
$S:31}
A.hg.prototype={
$1(a){return A.u(a)!==this.a},
$S:4}
A.fV.prototype={
$1(a){var s
t.L.a(a)
s=J.v(a)
if(s.gK(a))return
if(this.a.k(0,s.ad(a,",")))B.a.k(this.b,a)},
$S:32}
A.fW.prototype={
$1(a){return A.u(a)!==this.a},
$S:4}
A.h4.prototype={
$2(a,b){var s,r
A.u(a)
A.u(b)
s=this.a
r=B.b.B(A.kU(s,a),A.kU(s,b))
return r!==0?r:B.b.B(a,b)},
$S:1}
A.hi.prototype={
$0(){var s=t.S
return A.t(s,s)},
$S:7}
A.hj.prototype={
$0(){var s=t.S
return A.t(s,s)},
$S:7}
A.hk.prototype={
$2(a,b){var s,r,q
A.u(a)
A.u(b)
s=this.a
r=s.l(0,b)
if(r==null)r=0
s=s.l(0,a)
q=B.b.B(r,s==null?0:s)
return q!==0?q:B.b.B(a,b)},
$S:1}
A.ha.prototype={
$2(a,b){var s,r
A.u(a)
A.u(b)
s=this.a
r=s.l(0,a)
if(r==null)r=0
s=s.l(0,b)
return r>=(s==null?0:s)?a:b},
$S:1}
A.hb.prototype={
$2(a,b){var s,r,q,p,o,n
A.u(a)
A.u(b)
s=this.b
r=this.a
q=A.kT(s,r.a,a)
p=A.kT(s,r.a,b)
if(q!==p)return q<p?a:b
s=this.c
o=s.l(0,a)
if(o==null)o=0
n=s.l(0,b)
if(n==null)n=0
if(o!==n)return o>n?a:b
return a<b?a:b},
$S:1}
A.fq.prototype={
$1(a){return A.u(a)!==this.a},
$S:4}
A.fl.prototype={
$1(a){var s=this.a.l(0,A.u(a))
s.toString
return s},
$S:0}
A.fw.prototype={
$1(a){var s,r
A.u(a)
s=this.a
r=s.length
if(a>=r)throw A.b(B.vC)
if(!(a>=0))return A.d(s,a)
return s[a]},
$S:0}
A.fR.prototype={
$2(a,b){return(A.u(a)|B.b.F(1,B.b.I(A.kH(A.u(b)),6)))>>>0},
$S:1}
A.fS.prototype={
$2(a,b){return(A.u(a)|B.b.F(1,B.b.I(A.u(b),6)))>>>0},
$S:1}
A.hA.prototype={
$1(a){return A.W(this.a,A.u(a))},
$S:0}
A.hB.prototype={
$2(a,b){return(A.u(a)|B.b.F(1,B.b.I(A.u(b),6)))>>>0},
$S:1}
A.hC.prototype={
$2(a,b){return(A.u(a)|B.b.F(1,B.b.I(A.u(b),6)))>>>0},
$S:1}
A.fT.prototype={
$1(a){return A.W(this.a,A.u(a))},
$S:0}
A.fF.prototype={
$1(a){var s,r
A.u(a)
s=this.a
r=A.cE(s,a)
if(r==null)throw A.b(A.az("Color "+a+" is outside dynamic profile "+s.q(0)))
return r},
$S:0}
A.h1.prototype={
$2(a,b){var s=this.a
if(s.length>=4)return
if(!A.jA(a,this.b.c))return
if(!this.c.k(0,a))return
B.a.k(s,new A.e1(a,b))},
$S:17}
A.h2.prototype={
$2(a,b){var s,r,q
A.u(a)
A.u(b)
s=this.a
r=s.l(0,b)
r.toString
s=s.l(0,a)
s.toString
q=B.b.B(r,s)
return q!==0?q:B.b.B(a,b)},
$S:1}
A.fn.prototype={
$2(a,b){if(!A.jA(a,this.a.c))return
if(!this.b.k(0,a))return
B.a.k(this.c,new A.e1(a,b))},
$S:17}
A.fo.prototype={
$2(a,b){var s,r,q
A.u(a)
A.u(b)
s=this.a
r=s.l(0,b)
r.toString
s=s.l(0,a)
s.toString
q=B.b.B(r,s)
return q!==0?q:B.b.B(a,b)},
$S:1}
A.fu.prototype={
$2(a,b){var s,r=t.c
r.a(a)
r.a(b)
s=B.b.B(a.b,b.b)
if(s!==0)return s
return B.b.B(a.a,b.a)},
$S:18}
A.h8.prototype={
$1(a){return t.f1.a(a).a},
$S:19}
A.h9.prototype={
$1(a){return t.f1.a(a).a},
$S:19}
A.fL.prototype={
$2(a,b){var s=t.V
return B.b.B(s.a(a).b,s.a(b).b)},
$S:5}
A.fM.prototype={
$2(a,b){var s=t.V
return B.b.B(s.a(a).b,s.a(b).b)},
$S:5}
A.fN.prototype={
$2(a,b){var s=t.V
return B.b.B(s.a(a).b,s.a(b).b)},
$S:5}
A.fO.prototype={
$2(a,b){var s=t.V
return B.b.B(s.a(a).b,s.a(b).b)},
$S:5}
A.fI.prototype={
$2(a,b){var s=t.V
return B.b.B(s.a(a).b,s.a(b).b)},
$S:5}
A.fJ.prototype={
$2(a,b){var s=t.V
return B.b.B(s.a(a).b,s.a(b).b)},
$S:5}
A.fK.prototype={
$2(a,b){var s=t.V
return B.b.B(s.a(a).b,s.a(b).b)},
$S:5}
A.h6.prototype={
$2(a,b){var s=t.B
return B.b.B(s.a(a).b,s.a(b).b)},
$S:20}
A.h7.prototype={
$2(a,b){var s=t.B
return B.b.B(s.a(a).b,s.a(b).b)},
$S:20}
A.hf.prototype={
$2(a,b){var s,r,q,p=t.c
p.a(a)
p.a(b)
s=B.b.B(a.b,b.b)
if(s!==0)return s
r=B.b.B(a.a,b.a)
if(r!==0)return r
q=B.b.B(a.d,b.d)
return q!==0?q:B.b.B(a.c,b.c)},
$S:18}
A.bZ.prototype={
gm(a){return this.b}}
A.e4.prototype={
gm(a){return this.b-this.a+1}}
A.iU.prototype={}
A.cp.prototype={
gm(a){return this.c}}
A.f0.prototype={}
A.cT.prototype={
sez(a){this.d=t.gb.a(a)}}
A.bX.prototype={
gm(a){return this.c}}
A.cS.prototype={}
A.e3.prototype={}
A.e2.prototype={}
A.iV.prototype={}
A.iW.prototype={
aZ(a,b){var s,r,q,p,o,n,m,l,k=this.a+a,j=this.b
B.a.n(j,k,b)
s=this.c
B.a.n(s,k,a)
k=B.b.I(k,1)
for(r=j.length,q=s.length;k>0;){p=k*2
if(!(p<r))return A.d(j,p)
o=j[p]
if(!(p<q))return A.d(s,p)
n=s[p];++p
if(!(p<r))return A.d(j,p)
m=j[p]
if(!(p<q))return A.d(s,p)
l=A.k1(o,n,m,s[p])
B.a.n(j,k,l.a)
B.a.n(s,k,l.b)
k=k>>>1}},
cw(a,b){var s,r,q,p,o,n,m,l,k,j
if(a>=b)return null
s=this.a
r=a+s
q=b+s
for(s=this.b,p=s.length,o=this.c,n=o.length,m=0,l=-1;r<q;){if((r&1)===1){if(!(r>=0&&r<p))return A.d(s,r)
k=s[r]
if(!(r<n))return A.d(o,r)
j=A.k1(m,l,k,o[r])
m=j.a
l=j.b;++r}if((q&1)===1){--q
if(!(q>=0&&q<p))return A.d(s,q)
k=s[q]
if(!(q<n))return A.d(o,q)
j=A.k1(m,l,k,o[q])
m=j.a
l=j.b}r=B.b.I(r,1)
q=B.b.I(q,1)}return l<0?null:new A.iV(m,l)}}
A.bk.prototype={
U(){return"_V3AdaptiveBitplaneMode."+this.b}}
A.bj.prototype={}
A.f1.prototype={}
A.e5.prototype={
gm(a){return this.b.length}}
A.bY.prototype={}
A.bW.prototype={}
A.cn.prototype={}
A.C.prototype={}
A.av.prototype={}
A.iX.prototype={}
A.aC.prototype={}
A.f_.prototype={}
A.bb.prototype={}
A.bC.prototype={}
A.iT.prototype={}
A.iS.prototype={}
A.cU.prototype={}
A.co.prototype={}
A.bc.prototype={}
A.e1.prototype={}
A.iY.prototype={
see(a){this.x=t.eg.a(a)},
seA(a){this.y=t.cy.a(a)},
seB(a){this.z=t.cy.a(a)}}
A.bl.prototype={}
A.ag.prototype={
gv(a){return this.a.length*8+this.c},
h(a,b){var s,r,q,p,o,n,m=this
if(b<0||b>32)throw A.b(B.cn)
if(b===0)return
if(a<0||a>=B.b.P(1,b))throw A.b(B.tC)
for(s=m.a,r=a,q=b;q>0;){p=m.c
o=Math.min(8-p,q)
n=B.b.P(1,o)
n=(m.b|B.b.P((r&n-1)>>>0,p))>>>0
m.b=n
p+=o
m.c=p
r=B.b.ai(r,o)
q-=o
if(p===8){B.a.k(s,n)
m.c=m.b=0}}},
eP(a,b){var s,r,q,p,o
if(b<0||b>a.length*8)throw A.b(B.rZ)
for(s=a.length,r=b,q=0;r>0;){p=Math.min(8,r)
o=B.b.P(1,p)
if(!(q<s))return A.d(a,q)
this.h(a[q]&o-1,p)
r-=p;++q}},
eT(a){var s,r
if(a<0)throw A.b(B.cn)
for(s=a;s>0;){r=Math.min(s,32)
this.h(0,r)
s-=r}},
a9(a){var s,r,q
if(a<0)throw A.b(B.cc)
s=a
do{r=s&127
s=B.b.I(s,7)
q=s!==0
this.h(q?r|128:r,8)}while(q)},
S(a,b){if(b<0||a<0||a>b)throw A.b(B.co)
if(b<=7){this.h(a,B.b.gv(b))
return}this.R(a)},
ag(a,b){var s=this
if(b<0||a<0||a>b)throw A.b(B.t8)
if(b<=7){s.h(a,B.b.gv(b))
return}if(a<=3){s.h(0,1)
s.h(a,2)
return}if(a<=19){s.h(1,2)
s.h(a-4,4)
return}if(a<=275){s.h(3,3)
s.h(a-20,8)
return}s.h(7,3)
s.h(a-276,B.b.gv(b-276))},
R(a){var s=this
if(a<0)throw A.b(B.ce)
if(a<=3){s.h(0,1)
s.h(a,2)}else if(a<=19){s.h(1,2)
s.h(a-4,4)}else if(a<=275){s.h(3,3)
s.h(a-20,8)}else{s.h(7,3)
s.a9(a)}},
am(){var s=this
if(s.c>0){B.a.k(s.a,s.b)
s.c=s.b=0}}}
A.iR.prototype={
i(a){var s,r,q,p,o,n,m,l,k,j=this
if(a<0||a>32)throw A.b(B.vu)
for(s=j.a,r=s.length,q=a,p=0,o=0;q>0;){n=j.b
if(n>=r)throw A.b(B.vw)
m=j.c
l=Math.min(8-m,q)
k=B.b.P(1,l)
p=(p|B.b.P(B.b.bn(s[n],m)&k-1,o))>>>0
m+=l
j.c=m
if(m===8){j.b=n+1
j.c=0}o+=l
q-=l}return p},
ae(){var s,r,q,p
for(s=0,r=0,q=0;q<5;++q){p=this.i(8)
s=(s|B.b.F(p&127,r))>>>0
if((p&128)===0)return s
r+=7}throw A.b(B.va)},
N(a){var s
if(a<0)throw A.b(B.vK)
s=a<=7?this.i(B.b.gv(a)):this.O()
if(s>a)throw A.b(B.ua)
return s},
af(a){var s,r,q=this
if(a<0)throw A.b(B.v5)
if(a<=7)return q.i(B.b.gv(a))
s=A.bS()
if(q.i(1)===0)s.sG(q.i(2))
else if(q.i(1)===0)s.sG(q.i(4)+4)
else if(q.i(1)===0)s.sG(q.i(8)+20)
else{if(a<276)throw A.b(B.vi)
s.sG(q.i(B.b.gv(a-276))+276)}r=s.E()
if(typeof r!=="number")return r.bI()
if(r>a)throw A.b(B.vp)
return s.E()},
O(){var s=this
if(s.i(1)===0)return s.i(2)
if(s.i(1)===0)return s.i(4)+4
if(s.i(1)===0)return s.i(8)+20
return s.ae()}}
A.f2.prototype={
eh(a){return this.a2(A.bd(t.A.a(a),!1),1)},
a2(a,b){var s,r,q,p=this,o=p.a+a.a*b
p.a=o
s=p.b+a.b*b
p.b=s
r=p.c+a.c*b
p.c=r
q=p.d+a.d*b
p.d=q
if(o>16384||s>65536||r>8192||q>262144)throw A.b(B.uJ)}}
A.cq.prototype={}
A.hF.prototype={
bz(a0){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a
try{h=a0.length
if(h===0)throw A.b(B.v2)
if(0>=h)return A.d(a0,0)
s=a0[0]
h=A.eN(a0,1,null)
g=A.lP(h,null)
f=this.dP(g)
g.eq()
r=new A.iz(f,A.eN(h,0,g.c+7>>>3))
q=r.a
p=r.b
o=new A.j0(A.eN(a0,1+J.J(p),null))
n=null
m=null
h=o
if(h.a.length-h.b>0){l=o.ao()
h=l
if(typeof h!=="number")return h.bH()
if((h&4294967292)>>>0!==0)throw A.b(B.v1)
h=l
if(typeof h!=="number")return h.bH()
if((h&1)!==0){k=o.eK()
h=k
if(typeof h!=="number")return h.aa()
if(h<=0)throw A.b(B.vo)
h=o
e=A.u(k)
if(e<0||e>h.a.length-h.b)A.k(B.cu)
d=h.a
c=h.b
b=A.eN(d,c,c+e)
h.b+=e
n=B.ak.ek(new Uint8Array(A.aD(b)))}h=l
if(typeof h!=="number")return h.bH()
if((h&2)!==0){h=o
m=(h.ao()|h.ao()<<8|h.ao()<<16|h.ao()<<24)>>>0}h=o
if(h.a.length-h.b!==0)throw A.b(B.u8)}h=n
e=m
return new A.f6(q,s,h,e)}catch(a){h=A.aE(a)
if(h instanceof A.dj)throw a
else if(h instanceof A.f)throw a
else if(h instanceof A.aU){j=h
throw A.b(A.ar(j.a))}else{i=h
h=A.ar("Invalid v4 payload: "+A.F(i))
throw A.b(h)}}},
dm(b6,b7){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0,b1,b2=this,b3=null,b4={},b5=b6.a
if(!(b5===B.O||b5===B.P))throw A.b(B.rH)
b5=t.t
s=new A.I(A.c([],b5))
r=b6.b
q=Math.max(1,B.b.gv(r+A.b5(r)*2-1))
p=b6.c
o=Math.max(1,B.b.gv(p+A.b5(p)*2-1))
n=Math.max(1,J.bm(Math.max(r,p)-1))
m=b6.e
l=Math.max(1,B.b.gv((A.O(m)?A.bq(m).length:J.J(A.di(m)))-1))
k=b6.w
s.h((A.jP(k)?B.P:B.O).a,2)
s.h(m.a,4)
A.ot(s,r,p)
j=b6.d
i=B.a.aS(j,A.ad(m))
h=i<0?b3:i
g=h==null||b6.f!==h
s.h(g?1:0,1)
if(g)A.ex(s,b6,b6.f,l)
b4.a=new A.aW(b3,B.a.aS(j,A.kx(m)),1)
b4.b=B.aZ
b4.c=Math.max(1,B.b.t(r*12,100))
f=A.c([],t.d)
j=A.q(k)
e=j.j("a3<1>")
d=A.n(new A.a3(k,j.j("x(1)").a(new A.hP()),e),e.j("m.E"))
c={}
for(c.a=0,k=t.S;j=c.a,j<d.length;c={},c.a=j){b={}
a=d[j]
if(a instanceof A.aK){j=a.e
e=a.f
a0=a.w
a1=a.r
a2=new A.e6(m,b7,j,e,a0,a1,A.py(m,b7,j,e,a0,a1))
a3=$.dq.l(0,a2)
if(a3==null){a4=A.ff(a1,!1,k)
a4.$flags=3
a5=new A.et(j,e,m,a4,a0)
j=A.ky()
A.o6(a5)
j=j.e_(a5,b3,b3,!1,b7,!1,!0,!1,b3).a.a
if(0>=j.length)return A.d(j,0)
a6=new A.f4(j[0]>>>4,new Uint8Array(A.aD(A.eN(j,1,b3))))
A.or(a2,a6)
a3=a6}a7=new A.I(A.c([],b5))
a7.h(15,4)
a7.h(14,4)
j=a.c
e=a.d
a0=Math.min(16,Math.max(1,B.b.t(r+7,8)))
if(!(j>=-a0&&j<r+a0))A.k(B.i)
a7.h(j+a0,q)
j=Math.min(16,Math.max(1,B.b.t(p+7,8)))
if(!(e>=-j&&e<p+j))A.k(B.i)
a7.h(e+j,o)
a7.h(a3.a,4)
j=a3.b
a7.R(j.length)
a7.eQ(j)
s.ah(a7)
j=++c.a
continue}b4.a=b2.cq(s,b4.a,a.a,b6,l,n)
b.a=null
j=new A.hQ(c,b4,b,b2,d,f,b6,l,q,o,n)
j.$1(!1)
j.$1(!0)
a8=b.a
if(a8!=null){s.ah(a8.b)
j=a8.a
B.a.C(f,j)
b4.a=B.a.gM(j).a
j=c.a=c.a+j.length
continue}a9=a instanceof A.R?b2.d1(d,c.a):B.c_
if(a9.length>=2){b0=b2.de(a9,p,r,q,o)
b1=b2.dr(a9,f,b4.a,b4.b,b4.c,b6,p,l,n,r,q,o)
s.ah(b0.d<b1.d?b0:b1)
B.a.C(f,a9)
j=c.a=c.a+a9.length
continue}s.ah(b2.ba(a,f,b4.a,b4.b,b4.c,b6,p,l,n,r,q,o))
if(a instanceof A.aL){b4.b=a.f
b4.c=a.e}B.a.k(f,a)
j=++c.a}s.h(0,4)
return s.aE()},
dP(b9){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0,b1,b2,b3,b4,b5,b6,b7,b8=b9.i(2)
if(!(b8<4))return A.d(B.bY,b8)
s=B.bY[b8]
if(!(s===B.O||s===B.P))throw A.b(B.vX)
r=b9.i(4)
if(r>=16)throw A.b(B.u9)
q=B.ae[r]
p=A.op(b9)
o=p.b
n=p.a
m=Math.max(1,B.b.gv((A.O(q)?A.bq(q).length:J.J(A.di(q)))-1))
l=A.c([],t.t)
k=t.S
j=new A.hY(A.t(k,k),l)
i=new A.i_(b9,new A.hZ(b9,m,q,j))
m=Math.max(1,B.b.gv(o+A.b5(o)*2-1))
h=Math.max(1,B.b.gv(n+A.b5(n)*2-1))
g=Math.max(1,J.bm(Math.max(o,n)-1))
f=j.$1(A.ad(q))
e=b9.i(1)!==0?i.$0():f
d=new A.aW(null,j.$1(A.kx(q)),1)
c=Math.max(1,B.b.t(o*12,100))
b=t.d
a=A.c([],b)
a0=A.c([],b)
a1=new A.f2()
a2=new A.hX(o,n,q,l,a,a0)
for(b=s===B.P,a3=h+1,a4=m+1,a5=d,a6=B.aZ;;){a7=b9.i(4)
if(a7===0)break
switch(a7){case 1:a5=a5.aQ(i.$0())
break
case 2:a5=a5.aR(i.$0())
break
case 3:a5=a5.bw(b9.i(g)+1)
break
case 12:if(a0.length===0)throw A.b(B.ct)
a8=b9.i(a4)
a9=(a8&1)===0?a8>>>1:-(a8+1>>>1)
a8=b9.i(a3)
b0=(a8&1)===0?a8>>>1:-(a8+1>>>1)
a1.a2(A.bd(B.a.gM(a0),!0),1)
a2.$1(B.a.gM(a0).X(a9,b0).Y(a5))
break
case 14:if(a0.length===0)throw A.b(B.ct)
a8=b9.i(2)
if(!(a8<4))return A.d(B.c,a8)
b1=B.c[a8]
a8=b9.i(b1)
a9=(a8&1)===0?a8>>>1:-(a8+1>>>1)
a8=b9.i(b1)
b0=(a8&1)===0?a8>>>1:-(a8+1>>>1)
a1.a2(A.bd(B.a.gM(a0),!0),1)
a2.$1(B.a.gM(a0).X(a9,b0).Y(a5))
break
case 15:b2=this.cb(b9,a5,b,a1,0,n,a0,i,q,g,a6,c,o,m,h)
a5=b2.a
b3=b2.b
a6=b3==null?a6:b3
b4=b2.c
c=b4==null?c:b4
for(a8=b2.d,b5=a8.length,b6=0;b6<a8.length;a8.length===b5||(0,A.l)(a8),++b6)a2.$1(a8[b6])
break
default:b7=this.cc(a7,b9,a5,n,g,o,m,h)
a1.a2(A.bd(b7,!1),1)
a2.$1(b7)}}if(b&&!A.jP(a))throw A.b(B.uA)
return new A.ey(s,o,n,A.S(l,k),q,e,d,A.S(a,t.A))},
cq(a,b,c,d,e,f){var s,r,q,p,o,n,m,l,k,j,i,h,g
if(b.H(0,c))return b
s=t.t
r=new A.I(A.c([],s))
q=c.a
p=b.a!=q
if(p){r.h(1,4)
A.ex(r,d,q,e)}o=c.b
n=b.b!=o
if(n){r.h(2,4)
A.ex(r,d,o,e)}m=c.c
l=b.c!==m
if(l){r.h(3,4)
r.h(m-1,f)}k=p?1:0
j=n?2:0
i=l?4:0
h=new A.I(A.c([],s))
h.h(15,4)
h.h(11,4)
h.h(k|j|i,3)
if(p)A.ex(h,d,q,e)
if(n)A.ex(h,d,o,e)
if(l)h.h(m-1,f)
g=A.c([r,h],t.p)
B.a.J(g,new A.i9())
a.ah(B.a.gA(g))
return c},
ba(a,b,c,d,e,f,g,h,i,j,k,l){var s,r,q,p,o,n,m
t.C.a(b)
s=A.c([this.ds(a,c,d,e,f,g,h,i,j,k,l)],t.p)
r=Math.min(b.length,8)
for(q=1;q<=r;++q){p=b.length
o=p-q
if(!(o>=0))return A.d(b,o)
n=A.ew(b[o],a)
if(n==null)continue
m=q===1?this.di(n,g,j,k,l):this.dg(q,n,g,j,k,l)
if(m!=null)B.a.k(s,m)}B.a.J(s,new A.hJ())
return B.a.gA(s)},
d1(a,b){var s,r,q,p,o,n,m,l
t.C.a(a)
if(!(b<a.length))return A.d(a,b)
s=a[b]
if(!(s instanceof A.R))return B.c_
r=A.c([s],t.M)
for(q=b+1,p=s.a,o=p.a,n=p.b,p=p.c;q<a.length;++q){m=a[q]
if(m instanceof A.R){l=m.a
l=!(o==l.a&&n==l.b&&p===l.c)}else l=!0
if(l)break
B.a.k(r,m)}return r},
d2(a,b,c,d,e){var s,r,q,p,o,n,m=t.C
m.a(a)
m.a(c)
if(c.length===0||b>=a.length)return B.V
if(!(b<a.length))return A.d(a,b)
s=a[b]
if(!this.bS(s.a,d,e))return B.V
r=A.ew(B.a.gM(c),s)
if(r==null)return B.V
q=A.c([s],t.d)
for(p=b+1,o=s;p<a.length;++p,o=n){n=a[p]
if(!this.bS(n.a,d,e))break
if(!J.ah(A.ew(o,n),r))break
B.a.k(q,n)}return q},
bS(a,b,c){if(a.c!==b.c)return!1
return c?a.a==b.a:a.b==b.b},
c_(a,b,c,d,e,f,g,h,i,j,k,a0){var s,r,q,p,o,n,m,l=t.C
l.a(a)
l.a(b)
s=new A.I(A.c([],t.t))
l=A.n(b,t.A)
for(r=a.length,q=h,p=g,o=c,n=0;n<a.length;a.length===r||(0,A.l)(a),++n){m=a[n]
o=this.cq(s,o,m.a,d,e,f)
s.ah(this.ba(m,l,o,p,q,d,i,e,f,j,k,a0))
if(m instanceof A.aL){p=m.f
q=m.e}B.a.k(l,m)}return s},
ds(a5,a6,a7,a8,a9,b0,b1,b2,b3,b4,b5){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3=this,a4=null
if(a5 instanceof A.aL){s=new A.I(A.c([],t.t))
s.h(15,4)
s.h(15,4)
s.h(0,4)
A.a7(s,a5.c,b4,b5,b0,b3)
r=a5.d
q=r!=null
p=a5.f
o=p!==a7
n=a5.e
m=n!==a8
l=q?1:0
k=o?2:0
j=m?4:0
s.h(l|k|j,3)
if(q)s.h(r-1,b4)
if(o)s.h(p.a,2)
if(m)s.h(n-1,b2)
i=A.on(a5.r)
r=i.b
s.R(r)
A.ou(s,i.a,r)
return s}if(a5 instanceof A.af)return a3.df(a5,b0,b3,b4,b5)
if(a5 instanceof A.aJ)return a3.du(a5,a6,a7,a8,a9,b0,b1,b2,b3,b4,b5)
h=A.c([a3.dt(a5,b0,b2,b3,b4,b5)],t.p)
A:{g=a5 instanceof A.ae
f=a4
if(g){e=a5.c
d=a5.d
f=d
c=e}else c=a4
if(g){if(c.a===f.a||c.b===f.b)B.a.C(h,a3.dd(a5,b0,b3,b4,b5))
B.a.C(h,a3.dw(0,A.c([c,f],t.n),b0,b3,b4,b5))
break A}r=a5 instanceof A.cG
b=a4
a=a4
if(r){a0=a5.c
b=a5.d
a=a5.e}else a0=a4
if(r){r=A.c([a0,b,a],t.n)
p=a5 instanceof A.ai
B.a.C(h,a3.bb(2,r,p?1:0,1,b0,b3,b4,b5))
if(p){a1=A.ol(a5)
if(a1!=null){r=a1.b
p=a1.a
s=new A.I(A.c([],t.t))
s.h(15,4)
s.h(8,4)
A.a7(s,a5.c,b4,b5,b0,b3)
A.a7(s,a5.d,b4,b5,b0,b3)
s.h(r?1:0,1)
s.h(p-1,b2)
B.a.k(h,s)}}break A}g=a5 instanceof A.as
f=a4
a1=a4
a2=a4
if(g){e=a5.c
d=a5.d
a1=a5.e
a2=a5.f
f=d
c=e}else c=a4
if(g){r=A.c([c,f],t.n)
p=a2?1:0
if(typeof a1!=="number")return a1.aj()
B.a.C(h,a3.bb(3,r,(p|(a1<0?1:0)<<1|Math.abs(a1)-1<<2)>>>0,2+b2,b0,b3,b4,b5))
break A}if(a5 instanceof A.R)break A
if(a5 instanceof A.aK)throw A.b(B.cm)}B.a.J(h,new A.hR())
return B.a.gA(h)},
du(a,b,c,d,e,f,g,h,i,j,k){var s=a.c,r=A.q(s),q=r.j("a3<1>"),p=A.n(new A.a3(s,r.j("x(1)").a(new A.hS()),q),q.j("m.E"))
if(p.length===0)throw A.b(B.c9)
s=new A.I(A.c([],t.t))
s.h(15,4)
s.h(13,4)
s.R(p.length-1)
s.ah(this.c_(p,B.V,b,e,g,h,c,d,f,i,j,k))
return s},
dt(a0,a1,a2,a3,a4,a5){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b=null,a=new A.I(A.c([],t.t))
A:{s=a0 instanceof A.R
r=s?a0.c:b
if(s){a.h(4,4)
A.a7(a,r,a4,a5,a1,a3)
break A}q=a0 instanceof A.ae
p=b
if(q){o=a0.c
n=a0.d
p=n
m=o}else m=b
if(q){a.h(5,4)
A.a7(a,m,a4,a5,a1,a3)
A.a7(a,p,a4,a5,a1,a3)
break A}l=a0 instanceof A.aA
k=b
j=b
if(l){i=a0.c
h=a0.d
g=a0.e
j=g
k=h
f=i}else f=b
if(l){e=A.li(a0)
if(e==null){a.h(6,4)
A.a7(a,f,a4,a5,a1,a3)
A.a7(a,k,a4,a5,a1,a3)
A.a7(a,j,a4,a5,a1,a3)}else{a.h(8,4)
a.h(e.c?1:0,1)
A.a7(a,e.a,a4,a5,a1,a3)
A.a7(a,e.b,a4,a5,a1,a3)}break A}l=a0 instanceof A.ai
k=b
j=b
if(l){i=a0.c
h=a0.d
g=a0.e
j=g
k=h
f=i}else f=b
if(l){e=A.li(a0)
if(e==null){a.h(7,4)
A.a7(a,f,a4,a5,a1,a3)
A.a7(a,k,a4,a5,a1,a3)
A.a7(a,j,a4,a5,a1,a3)}else{a.h(13,4)
a.h(e.c?1:0,1)
A.a7(a,e.a,a4,a5,a1,a3)
A.a7(a,e.b,a4,a5,a1,a3)}break A}q=a0 instanceof A.as
p=b
d=b
c=b
if(q){o=a0.c
n=a0.d
d=a0.e
c=a0.f
p=n
m=o}else m=b
if(q){a.h(11,4)
a.h(A.lR(c)?1:0,1)
A.a7(a,m,a4,a5,a1,a3)
A.a7(a,p,a4,a5,a1,a3)
if(typeof d!=="number")return d.aj()
a.h(d<0?1:0,1)
a.h(Math.abs(d)-1,a2)
break A}if(a0 instanceof A.af)throw A.b(B.tb)
if(a0 instanceof A.aJ)throw A.b(B.te)
if(a0 instanceof A.aL)throw A.b(B.rX)
if(a0 instanceof A.aK)throw A.b(B.cm)}return a},
dd(a,b,c,d,a0){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e
t.fO.a(a)
s=a.c
r=s.a
q=a.d
p=q.a
o=r===p
n=o?q.b-s.b:p-r
m=t.t
l=new A.I(A.c([],m))
l.h(15,4)
l.h(7,4)
l.h(o?1:0,1)
s=s.b
if(o){l.h(A.bI(r,c),d)
l.h(A.bI(s,b),a0)
l.h(A.bI(q.b,b),a0)}else{l.h(A.bI(s,b),a0)
l.h(A.bI(r,c),d)
l.h(A.bI(p,c),d)}k=A.c([l],t.p)
for(q=(-n<<1>>>0)-1,p=n>=0,j=b+7,i=c+7,h=n<<1>>>0,g=0;g<4;++g){f=B.c[g]
e=p?h:q
if(e>=B.b.F(1,f))continue
l=new A.I(A.c([],m))
l.h(15,4)
l.h(1,4)
l.h(o?1:0,1)
l.h(g,2)
e=Math.min(16,Math.max(1,B.b.t(i,8)))
if(!(r>=-e&&r<c+e))A.k(B.i)
l.h(r+e,d)
e=Math.min(16,Math.max(1,B.b.t(j,8)))
if(!(s>=-e&&s<b+e))A.k(B.i)
l.h(s+e,a0)
l.h(p?h:q,f)
B.a.k(k,l)}return k},
de(a,b,c,d,e){var s,r,q,p
t.bK.a(a)
s=A.q(a)
r=s.j("r<1,h>")
q=A.n(new A.r(a,s.j("h(1)").a(new A.hH()),r),r.j("p.E"))
s=A.c([this.da(q,b,c,d,e)],t.p)
for(p=0;p<4;++p)if(this.b4(q,B.c[p]))s.push(this.dn(q,b,p,B.c[p],c,d,e))
B.a.J(s,new A.hI())
return B.a.gA(s)},
dr(a,b,c,d,e,f,g,h,i,j,k,l){var s,r,q,p,o
t.bK.a(a)
t.C.a(b)
s=new A.I(A.c([],t.t))
r=A.n(b,t.A)
for(q=a.length,p=0;p<a.length;a.length===q||(0,A.l)(a),++p){o=a[p]
s.ah(this.ba(o,r,c,d,e,f,g,h,i,j,k,l))
B.a.k(r,o)}return s},
da(a,b,c,d,e){var s,r,q,p,o,n,m,l
t.v.a(a)
s=new A.I(A.c([],t.t))
s.h(15,4)
s.h(10,4)
s.h(0,1)
s.R(a.length-2)
for(r=a.length,q=b+7,p=c+7,o=0;o<a.length;a.length===r||(0,A.l)(a),++o){n=a[o]
m=n.a
l=Math.min(16,Math.max(1,B.b.t(p,8)))
if(!(m>=-l&&m<c+l))A.k(B.i)
s.h(m+l,d)
m=n.b
l=Math.min(16,Math.max(1,B.b.t(q,8)))
if(!(m>=-l&&m<b+l))A.k(B.i)
s.h(m+l,e)}return s},
dn(a,b,c,d,e,f,g){var s,r,q,p,o
t.v.a(a)
s=new A.I(A.c([],t.t))
s.h(15,4)
s.h(10,4)
s.h(1,1)
s.h(c,2)
s.R(a.length-2)
A.a7(s,B.a.gA(a),f,g,b,e)
for(r=1;r<a.length;++r){q=r-1
p=a[r].a-a[q].a
s.h(p>=0?p<<1>>>0:(-p<<1>>>0)-1,d)
p=a.length
if(!(r<p))return A.d(a,r)
o=a[r]
if(!(q<p))return A.d(a,q)
q=o.b-a[q].b
s.h(q>=0?q<<1>>>0:(-q<<1>>>0)-1,d)}return s},
bb(a,b,c,d,e,f,g,a0){var s,r,q,p,o,n,m,l,k,j,i,h
t.v.a(b)
s=A.c([],t.p)
for(r=e+7,q=f+7,p=d>0,o=t.t,n=0;n<4;++n){m=B.c[n]
if(!this.b4(b,m))continue
l=new A.I(A.c([],o))
l.h(15,4)
l.h(a,4)
if(p)l.h(c,d)
l.h(n,2)
k=B.a.gA(b)
j=k.a
i=Math.min(16,Math.max(1,B.b.t(q,8)))
if(!(j>=-i&&j<f+i))A.k(B.i)
l.h(j+i,g)
k=k.b
j=Math.min(16,Math.max(1,B.b.t(r,8)))
if(!(k>=-j&&k<e+j))A.k(B.i)
l.h(k+j,a0)
for(h=1;h<b.length;++h){k=h-1
j=b[h].a-b[k].a
l.h(j>=0?j<<1>>>0:(-j<<1>>>0)-1,m)
j=b.length
if(!(h<j))return A.d(b,h)
i=b[h]
if(!(k<j))return A.d(b,k)
k=i.b-b[k].b
l.h(k>=0?k<<1>>>0:(-k<<1>>>0)-1,m)}B.a.k(s,l)}return s},
dw(a,b,c,d,e,f){return this.bb(a,b,0,0,c,d,e,f)},
df(a,b,c,d,e){var s,r=this,q=A.c([r.dc(a,b,c,d,e)],t.p)
B.a.C(q,r.dv(a,b,c,d,e))
q.push(r.dk(a,b,c,d,e))
B.a.C(q,r.dj(a,b,c,d,e))
for(s=0;s<4;++s)q.push(r.dq(a,b,s,B.c[s],c,d,e))
B.a.J(q,new A.hK())
return B.a.gA(q)},
dc(a,b,c,d,e){var s,r,q,p,o,n,m,l=a.d,k=l?3:2,j=new A.I(A.c([],t.t))
j.h(9,4)
j.h(l?1:0,1)
s=a.c
r=s.length
j.R(r-k)
for(l=b+7,q=c+7,p=0;p<r;++p){o=s[p]
n=o.a
m=Math.min(16,Math.max(1,B.b.t(q,8)))
if(!(n>=-m&&n<c+m))A.k(B.i)
j.h(n+m,d)
n=o.b
m=Math.min(16,Math.max(1,B.b.t(l,8)))
if(!(n>=-m&&n<b+m))A.k(B.i)
j.h(n+m,e)}return j},
dq(a,b,c,d,e,f,g){var s,r,q,p,o,n=a.d,m=n?3:2,l=new A.I(A.c([],t.t))
l.h(10,4)
l.h(n?1:0,1)
l.h(c,2)
s=a.c
r=s.length
l.R(r-m)
A.a7(l,B.a.gA(s),f,g,b,e)
for(q=1;q<r;++q){p=s[q-1]
o=s[q]
this.cp(l,o.a,p.a,d,f,e)
this.cp(l,o.b,p.b,d,g,b)}return l},
dv(a2,a3,a4,a5,a6){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0=a2.c,a1=a0.length
if(a1<2)return B.c0
s=t.t
r=A.c([],s)
q=A.c([],t.u)
for(p=1;p<a1;++p){o=a0[p-1]
n=a0[p]
m=n.a-o.a
l=n.b-o.b
k=m===0
if(!k&&l!==0)return B.c0
B.a.k(q,k)
B.a.k(r,k?l:m)}k=a2.d
j=k?3:2
i=A.c([],t.p)
for(h=a3+7,g=a4+7,a1-=j,f=0;f<4;++f){e=B.c[f]
if(B.a.aP(r,new A.hT(this,e)))continue
d=new A.I(A.c([],s))
d.h(15,4)
d.h(4,4)
d.h(k?1:0,1)
d.h(f,2)
d.R(a1)
c=B.a.gA(a0)
b=c.a
a=Math.min(16,Math.max(1,B.b.t(g,8)))
if(!(b>=-a&&b<a4+a))A.k(B.i)
d.h(b+a,a5)
c=c.b
b=Math.min(16,Math.max(1,B.b.t(h,8)))
if(!(c>=-b&&c<a3+b))A.k(B.i)
d.h(c+b,a6)
for(p=0;p<r.length;++p){if(!(p<q.length))return A.d(q,p)
d.h(q[p]?1:0,1)
if(!(p<r.length))return A.d(r,p)
c=r[p]
d.h(c>=0?c<<1>>>0:(-c<<1>>>0)-1,e)}B.a.k(i,d)}return i},
dk(a,b,c,d,e){var s,r,q,p=a.c,o=A.lk(p).a,n=o[1],m=o[0],l=n-1,k=Math.max(1,B.b.gv(l)),j=m-1,i=Math.max(1,B.b.gv(j)),h=a.d,g=h?3:2,f=new A.I(A.c([],t.t))
f.h(15,4)
f.h(5,4)
f.h(h?1:0,1)
s=p.length
f.R(s-g)
A.a7(f,new A.h(o[2],o[3]),d,e,b,c)
f.h(l,d)
f.h(j,e)
for(r=0;r<s;++r){q=p[r]
f.h(q.a-o[2],k)
f.h(q.b-o[3],i)}return f},
dj(a0,a1,a2,a3,a4){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e=a0.c,d=A.lk(e),c=A.q(e),b=c.j("r<1,h>"),a=A.n(new A.r(e,c.j("h(1)").a(new A.hO(d)),b),b.j("p.E"))
c=d.a
b=Math.max(1,B.b.gv(c[1]-1))
s=Math.max(1,B.b.gv(c[0]-1))
r=a0.d
q=r?3:2
p=A.c([],t.p)
for(o=a1+7,n=a2+7,e=e.length-q,m=t.t,l=0;l<4;++l){k=B.c[l]
if(!this.b4(a,k))continue
j=new A.I(A.c([],m))
j.h(15,4)
j.h(6,4)
j.h(r?1:0,1)
j.h(l,2)
j.R(e)
i=c[2]
h=c[3]
g=Math.min(16,Math.max(1,B.b.t(n,8)))
if(!(i>=-g&&i<a2+g))A.k(B.i)
j.h(i+g,a3)
i=Math.min(16,Math.max(1,B.b.t(o,8)))
if(!(h>=-i&&h<a1+i))A.k(B.i)
j.h(h+i,a4)
j.h(c[1]-1,a3)
j.h(c[0]-1,a4)
j.h(B.a.gA(a).a,b)
j.h(B.a.gA(a).b,s)
for(f=1;f<a.length;++f){i=f-1
h=a[f].a-a[i].a
j.h(h>=0?h<<1>>>0:(-h<<1>>>0)-1,k)
h=a.length
if(!(f<h))return A.d(a,f)
g=a[f]
if(!(i<h))return A.d(a,i)
i=g.b-a[i].b
j.h(i>=0?i<<1>>>0:(-i<<1>>>0)-1,k)}B.a.k(p,j)}return p},
cp(a,b,c,d,e,f){var s=A.bt(b-c)
if(s<B.b.F(1,d)){a.h(0,1)
a.h(s,d)}else{a.h(1,1)
a.h(A.bI(b,f),e)}},
di(a,b,c,d,e){var s,r,q,p,o,n,m,l,k,j,i=a.a
if(Math.abs(i)>c+A.b5(c)*2-1||Math.abs(a.b)>b+A.b5(b)*2-1)return null
s=t.t
r=new A.I(A.c([],s))
r.h(12,4)
r.h(A.bt(i),d+1)
q=a.b
r.h(A.bt(q),e+1)
r=A.c([r],t.p)
for(p=i<<1>>>0,o=q<<1>>>0,n=0;n<4;++n){m=B.c[n]
l=i>=0
k=l?p:(-i<<1>>>0)-1
j=B.b.F(1,m)
if(k<j)k=(q>=0?o:(-q<<1>>>0)-1)<j
else k=!1
if(k){k=new A.I(A.c([],s))
k.h(14,4)
k.h(n,2)
k.h(l?p:(-i<<1>>>0)-1,m)
k.h(q>=0?o:(-q<<1>>>0)-1,m)
r.push(k)}}B.a.J(r,new A.hN())
return B.a.gA(r)},
dg(a,b,c,d,e,f){var s,r,q,p,o,n,m,l,k,j,i,h
if(a<2||a>8)return null
s=b.a
if(Math.abs(s)>d+A.b5(d)*2-1||Math.abs(b.b)>c+A.b5(c)*2-1)return null
r=t.t
q=new A.I(A.c([],r))
q.h(15,4)
q.h(9,4)
p=a-1
q.h(p,3)
q.h(0,1)
q.h(A.bt(s),e+1)
o=b.b
q.h(A.bt(o),f+1)
q=A.c([q],t.p)
for(n=s<<1>>>0,m=o<<1>>>0,l=0;l<4;++l){k=B.c[l]
j=s>=0
i=j?n:(-s<<1>>>0)-1
h=B.b.F(1,k)
if(i<h)i=(o>=0?m:(-o<<1>>>0)-1)<h
else i=!1
if(i){i=new A.I(A.c([],r))
i.h(15,4)
i.h(9,4)
i.h(p,3)
i.h(1,1)
i.h(l,2)
i.h(j?n:(-s<<1>>>0)-1,k)
i.h(o>=0?m:(-o<<1>>>0)-1,k)
q.push(i)}}B.a.J(q,new A.hL())
return B.a.gA(q)},
b4(a,b){var s,r,q,p,o,n
t.v.a(a)
for(s=a.length,r=1;r<s;++r){q=a[r]
p=a[r-1]
o=q.a-p.a
o=o>=0?o<<1>>>0:(-o<<1>>>0)-1
n=B.b.F(1,b)
if(o<n){q=q.b-p.b
q=(q>=0?q<<1>>>0:(-q<<1>>>0)-1)>=n}else q=!0
if(q)return!1}return!0},
dh(a,b,c,d,e,f,g,h){var s,r,q,p,o,n,m,l
t.C.a(a)
s=A.c([this.c0(a,b,c,d,e,null,f,g,h)],t.p)
for(r=b.a,q=r<<1>>>0,p=b.b,o=p<<1>>>0,n=0;n<4;++n){m=B.c[n]
l=r>=0?q:(-r<<1>>>0)-1
m=B.b.F(1,m)
if(l<m)m=(p>=0?o:(-p<<1>>>0)-1)<m
else m=!1
if(m)s.push(this.c0(a,b,c,d,e,n,f,g,h))}B.a.J(s,new A.hM())
return B.a.gA(s)},
c0(a,b,c,d,e,f,g,a0,a1){var s,r,q,p,o,n,m,l,k,j,i,h
t.C.a(a)
s=new A.hV(g)
r=s.$1(c)
q=A.q(a).c
p=A.X(a,1,null,q).aP(0,new A.hU(s,r))
o=new A.I(A.c([],t.t))
o.h(15,4)
o.h(12,4)
o.h(g?1:0,1)
n=f==null
o.h(!n?1:0,1)
m=b.a
l=b.b
if(n){o.h(A.bt(m),a0+1)
o.h(A.bt(l),a1+1)}else{if(f>>>0!==f||f>=4)return A.d(B.c,f)
k=B.c[f]
o.h(f,2)
o.h(A.bt(m),k)
o.h(A.bt(l),k)}o.R(a.length-2)
o.h(p?1:0,1)
if(p)for(q=A.X(a,1,null,q),n=q.$ti,q=new A.P(q,q.gm(0),n.j("P<p.E>")),n=n.j("p.E"),m=d.e,l=d.d,j=l.length;q.p();){i=q.d
i=s.$1((i==null?n.a(i):i).a)
h=i!=null
o.h(h?1:0,1)
if(h){if(i<0||i>=j)A.k(B.cd)
if(i>>>0!==i||i>=j)return A.d(l,i)
o.h(A.hG(m,l[i]),e)}}return o},
cc(a,b,c,d,e,f,g,h){var s,r,q,p,o,n,m,l,k,j
switch(a){case 4:return new A.R(new A.h(A.y(b,g,f),A.y(b,h,d)),c,!0)
case 5:return new A.ae(new A.h(A.y(b,g,f),A.y(b,h,d)),new A.h(A.y(b,g,f),A.y(b,h,d)),c,!0)
case 6:case 7:s=new A.h(A.y(b,g,f),A.y(b,h,d))
r=new A.h(A.y(b,g,f),A.y(b,h,d))
q=new A.h(A.y(b,g,f),A.y(b,h,d))
return a===6?new A.aA(s,r,q,c,!0):new A.ai(s,r,q,c,!0)
case 8:case 13:p=b.i(1)
o=A.y(b,g,f)
n=A.y(b,h,d)
s=new A.h(o,n)
m=A.y(b,g,f)
l=A.y(b,h,d)
r=new A.h(m,l)
q=p!==0?new A.h(m,n):new A.h(o,l)
return a===8?new A.aA(s,r,q,c,!0):new A.ai(s,r,q,c,!0)
case 9:case 10:return this.dS(a,b,c,d,f,g,h)
case 11:p=b.i(1)
o=A.y(b,g,f)
n=A.y(b,h,d)
m=A.y(b,g,f)
l=A.y(b,h,d)
k=b.i(1)
j=b.i(e)+1
k=k!==0?-j:j
return new A.as(new A.h(o,n),new A.h(m,l),k,p!==0,c,!0)
default:throw A.b(A.ar("Unknown MCOimg v4 opcode: "+a))}},
cb(d2,d3,d4,d5,d6,d7,d8,d9,e0,e1,e2,e3,e4,e5,e6){var s,r,q,p,o,n,m,l,k,j,i,h,g,f,e,d,c,b,a,a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,b0,b1,b2,b3,b4,b5,b6,b7,b8,b9,c0,c1,c2,c3,c4,c5,c6,c7,c8,c9,d0=this,d1=null
t.C.a(d8)
t.g_.a(d9)
s=new A.i2(d5,d3)
r=d2.i(4)
switch(r){case 11:q=d2.i(3)
if(q===0)throw A.b(B.ui)
p=(q&1)!==0?d3.aQ(d9.$0()):d3
if((q&2)!==0)p=p.aR(d9.$0())
return new A.be((q&4)!==0?p.bw(d2.i(e1)+1):p,d1,d1,B.V)
case 0:o=d0.bj(d2,2,d7,e4,e5,e6)
n=o.length
if(0>=n)return A.d(o,0)
m=o[0]
if(1>=n)return A.d(o,1)
return s.$1(new A.ae(m,o[1],d3,!0))
case 1:n=d2.i(1)
m=d2.i(2)
if(!(m<4))return A.d(B.c,m)
l=B.c[m]
m=A.y(d2,e5,e4)
k=A.y(d2,e6,d7)
j=A.bK(d2.i(l))
i=n!==0?new A.h(m,k+j):new A.h(m+j,k)
A.os(i,e4,d7)
return s.$1(new A.ae(new A.h(m,k),i,d3,!0))
case 7:if(d2.i(1)!==0){h=A.y(d2,e5,e4)
return s.$1(new A.ae(new A.h(h,A.y(d2,e6,d7)),new A.h(h,A.y(d2,e6,d7)),d3,!0))}g=A.y(d2,e6,d7)
return s.$1(new A.ae(new A.h(A.y(d2,e5,e4),g),new A.h(A.y(d2,e5,e4),g),d3,!0))
case 2:n=d2.i(1)
o=d0.bj(d2,3,d7,e4,e5,e6)
m=o.length
if(n!==0){if(0>=m)return A.d(o,0)
n=o[0]
if(1>=m)return A.d(o,1)
k=o[1]
if(2>=m)return A.d(o,2)
k=new A.ai(n,k,o[2],d3,!0)
n=k}else{if(0>=m)return A.d(o,0)
n=o[0]
if(1>=m)return A.d(o,1)
k=o[1]
if(2>=m)return A.d(o,2)
k=new A.aA(n,k,o[2],d3,!0)
n=k}return s.$1(n)
case 3:n=d2.i(1)
m=d2.i(1)
f=d2.i(e1)+1
o=d0.bj(d2,2,d7,e4,e5,e6)
k=o.length
if(0>=k)return A.d(o,0)
e=o[0]
if(1>=k)return A.d(o,1)
k=o[1]
m=m!==0?-f:f
return s.$1(new A.as(e,k,m,n!==0,d3,!0))
case 8:d=new A.h(A.y(d2,e5,e4),A.y(d2,e6,d7))
c=new A.h(A.y(d2,e5,e4),A.y(d2,e6,d7))
n=d2.i(1)
f=d2.i(e1)+1
b=A.lj(d,c,n!==0?-f:f)
if(b==null)throw A.b(B.vH)
return s.$1(new A.ai(d,c,b,d3,!0))
case 9:a=d2.i(3)+1
if(a<2||a>d8.length)throw A.b(B.uz)
n=d2.i(1)
a0=A.bS()
a1=A.bS()
if(n!==0){n=d2.i(2)
if(!(n<4))return A.d(B.c,n)
l=B.c[n]
a0.sG(A.bK(d2.i(l)))
a1.sG(A.bK(d2.i(l)))}else{a0.sG(A.bK(d2.i(e5+1)))
a1.sG(A.bK(d2.i(e6+1)))}n=d8.length
m=n-a
if(!(m>=0))return A.d(d8,m)
a2=d8[m]
d5.a2(A.bd(a2,!0),1)
return new A.be(d3,d1,d1,A.c([a2.X(a0.E(),a1.E()).Y(d3)],t.d))
case 12:if(d8.length===0)throw A.b(B.vE)
a3=d2.i(1)!==0
n=d2.i(1)
a0=A.bS()
a1=A.bS()
if(n!==0){n=d2.i(2)
if(!(n<4))return A.d(B.c,n)
l=B.c[n]
a0.sG(A.bK(d2.i(l)))
a1.sG(A.bK(d2.i(l)))}else{a0.sG(A.bK(d2.i(e5+1)))
a1.sG(A.bK(d2.i(e6+1)))}a4=d2.O()+2
a5=d2.i(1)!==0
d5.a2(A.bd(B.a.gM(d8),!0),a4)
a6=A.c([],t.d)
a7=B.a.gM(d8)
for(a8=d3,a9=0;a9<a4;++a9,a7=b1){if(a9>0&&a5){b0=d9.$0()
a8=a3?d3.aR(b0):d3.aQ(b0)}n=a0.b
if(n===a0)A.k(A.kv(""))
m=a1.b
if(m===a1)A.k(A.kv(""))
b1=a7.X(n,m).Y(a8)
B.a.k(a6,b1)}return new A.be(a8,d1,d1,a6)
case 10:b2=d0.dQ(d2,d3,d7,e4,e5,e6)
B.a.Z(b2,d5.geg())
return new A.be(d3,d1,d1,b2)
case 4:return s.$1(d0.dR(d2,d3,d7,e4,e5,e6))
case 5:return s.$1(d0.dO(d2,d3,d7,e4,e5,e6))
case 6:return s.$1(d0.dN(d2,d3,d7,e4,e5,e6))
case 15:b3=d2.i(4)
if(b3!==0)throw A.b(A.jv("Unknown MCOimg v4 extended command: "+b3,4,4))
b4=d0.dT(d2,d3,e2,e3,d7,e1,e4,e5,e6)
d5.a2(A.bd(b4,!1),1)
return new A.be(d3,b4.f,b4.e,A.c([b4],t.d))
case 14:if(!d4)throw A.b(B.vF)
n=A.y(d2,e5,e4)
m=A.y(d2,e6,d7)
b5=d2.i(4)
b6=d2.O()
if(b6<2)A.k(B.uS)
b7=d2.eI(b6)
k=b7.length
b8=new Uint8Array(k+1)
b8[0]=(b5<<4|e0.a)>>>0
B.b0.cD(b8,1,1+k,b7)
b9=A.ky().d8(b8,!1)
if(b9.c!==e0)A.k(B.uN)
return s.$1(A.ln(b9.b,b9.d,b9.e,!0,b9.a,n,m))
case 13:if(d6>=8)throw A.b(B.vx)
a4=d2.O()+1
d5.a2(B.b6,1)
n=t.d
c0=A.c([],n)
a6=A.c([],n)
c1=new A.i1(a6,a4,c0)
for(m=d6+1,k=e6+1,e=e5+1,c2=e3,c3=e2,c4=d3;a6.length<a4;){c5=d2.i(4)
switch(c5){case 0:throw A.b(B.vJ)
case 1:c4=c4.aQ(d9.$0())
break
case 2:c4=c4.aR(d9.$0())
break
case 3:c4=c4.bw(d2.i(e1)+1)
break
case 12:if(c0.length===0)throw A.b(B.cq)
c6=d2.i(e)
a0=(c6&1)===0?c6>>>1:-(c6+1>>>1)
c6=d2.i(k)
a1=(c6&1)===0?c6>>>1:-(c6+1>>>1)
d5.a2(A.bd(B.a.gM(c0),!0),1)
c1.$1(A.c([B.a.gM(c0).X(a0,a1).Y(c4)],n))
break
case 14:if(c0.length===0)throw A.b(B.cq)
c6=d2.i(2)
if(!(c6<4))return A.d(B.c,c6)
l=B.c[c6]
c6=d2.i(l)
a0=(c6&1)===0?c6>>>1:-(c6+1>>>1)
c6=d2.i(l)
a1=(c6&1)===0?c6>>>1:-(c6+1>>>1)
d5.a2(A.bd(B.a.gM(c0),!0),1)
c1.$1(A.c([B.a.gM(c0).X(a0,a1).Y(c4)],n))
break
case 15:c7=d0.cb(d2,c4,!1,d5,m,d7,c0,d9,e0,e1,c3,c2,e4,e5,e6)
c4=c7.a
c8=c7.b
c3=c8==null?c3:c8
c9=c7.c
c2=c9==null?c2:c9
c1.$1(c7.d)
break
default:b1=d0.cc(c5,d2,c4,d7,e1,e4,e5,e6)
d5.a2(A.bd(b1,!1),1)
c1.$1(A.c([b1],n))}}return new A.be(d3,d1,d1,A.c([A.ez(a6,d3,!0)],n))
default:throw A.b(A.jv("Unknown MCOimg v4 extended opcode: "+r,4,4))}},
dT(a,b,c,d,e,f,g,a0,a1){var s,r,q,p,o,n,m,l,k=A.y(a,a0,g),j=A.y(a,a1,e),i=a.i(3),h=(i&1)!==0?a.i(a0)+1:null
if((i&2)!==0){o=a.i(2)
if(o>=3)throw A.b(B.vn)
n=B.c8[o]}else n=c
m=(i&4)!==0?a.i(f)+1:d
s=a.O()
r=A.oq(a,s)
q=null
try{q=A.lp(r,s)}catch(l){k=A.aE(l)
if(k instanceof A.H){p=k
if(p.a===B.cx||p.a===B.cz||p.a===B.a2)throw A.b(A.jv("MCOtxt: "+p.b,4,4))
throw A.b(A.ar("MCOtxt: "+p.b))}else throw l}return new A.aL(new A.h(k,j),h,m,n,q.a,b,!0)},
dR(a,b,c,d,e,f){var s,r,q,p,o,n,m,l,k,j,i,h=a.i(1)!==0,g=a.i(2)
if(!(g<4))return A.d(B.c,g)
s=B.c[g]
r=h?3:2
q=a.O()+r
p=A.c([new A.h(A.y(a,e,d),A.y(a,f,c))],t.n)
for(g=d+7,o=c+7;p.length<q;){n=B.a.gM(p)
m=a.i(1)
l=a.i(s)
k=(l&1)===0?l>>>1:-(l+1>>>1)
l=n.a
j=n.b
i=m!==0?new A.h(l,j+k):new A.h(l+k,j)
m=i.a
l=Math.min(16,Math.max(1,B.b.t(g,8)))
if(m>=-l&&m<d+l){m=i.b
l=Math.min(16,Math.max(1,B.b.t(o,8)))
m=!(m>=-l&&m<c+l)}else m=!0
if(m)A.k(B.j)
B.a.k(p,i)}return new A.af(A.S(p,t.i),h,b,!0)},
dQ(a,b,c,d,e,f){var s,r,q,p,o,n,m,l,k,j,i
if(a.i(1)!==0){s=a.i(2)
if(!(s<4))return A.d(B.c,s)
r=B.c[s]}else r=null
q=a.O()+2
p=A.c([new A.h(A.y(a,e,d),A.y(a,f,c))],t.n)
for(s=d+7,o=c+7;p.length<q;){if(r==null){n=a.i(e)
m=Math.min(16,Math.max(1,B.b.t(s,8)))
if(n>=d+m*2)A.k(B.j)
l=a.i(f)
k=Math.min(16,Math.max(1,B.b.t(o,8)))
if(l>=c+k*2)A.k(B.j)
B.a.k(p,new A.h(n-m,l-k))
continue}j=B.a.gM(p)
m=a.i(r)
m=(m&1)===0?m>>>1:-(m+1>>>1)
m=j.a+m
k=a.i(r)
k=(k&1)===0?k>>>1:-(k+1>>>1)
k=j.b+k
i=Math.min(16,Math.max(1,B.b.t(s,8)))
if(m>=-i&&m<d+i){i=Math.min(16,Math.max(1,B.b.t(o,8)))
i=!(k>=-i&&k<c+i)}else i=!0
if(i)A.k(B.j)
B.a.k(p,new A.h(m,k))}s=t.g8
s=A.n(new A.r(p,t.dx.a(new A.i0(b)),s),s.j("p.E"))
return s},
dO(a,b,c,d,e,f){var s,r,q,p,o,n=a.i(1)!==0,m=n?3:2,l=a.O()+m,k=A.y(a,e,d),j=A.y(a,f,c),i=a.i(e)+1,h=a.i(f)+1
if(!A.bJ(k+i-1,d)||!A.bJ(j+h-1,c))throw A.b(B.cs)
s=Math.max(1,B.b.gv(i-1))
r=Math.max(1,B.b.gv(h-1))
q=A.c([],t.n)
while(q.length<l){p=a.i(s)
if(p>=i)A.k(B.j)
o=a.i(r)
if(o>=h)A.k(B.j)
B.a.k(q,new A.h(k+p,j+o))}return new A.af(A.S(q,t.i),n,b,!0)},
dN(a,b,c,d,e,f){var s,r,q,p,o,n,m,l,k,j,i,h=a.i(1)!==0,g=a.i(2)
if(!(g<4))return A.d(B.c,g)
s=B.c[g]
r=h?3:2
q=a.O()+r
g=A.y(a,e,d)
p=A.y(a,f,c)
o=a.i(e)+1
n=a.i(f)+1
if(!A.bJ(g+o-1,d)||!A.bJ(p+n-1,c))throw A.b(B.cs)
m=Math.max(1,B.b.gv(o-1))
l=Math.max(1,B.b.gv(n-1))
k=A.c([new A.h(A.ll(a,m,o),A.ll(a,l,n))],t.n)
while(k.length<q){j=B.a.gM(k)
m=a.i(s)
m=(m&1)===0?m>>>1:-(m+1>>>1)
m=j.a+m
l=a.i(s)
l=(l&1)===0?l>>>1:-(l+1>>>1)
l=j.b+l
if(m<0||m>=o||l<0||l>=n)A.k(B.j)
B.a.k(k,new A.h(m,l))}m=t.eB
i=A.n(new A.r(k,t.bq.a(new A.hW(new A.h(g,p))),m),m.j("p.E"))
return new A.af(A.S(i,t.i),h,b,!0)},
dS(a,b,c,d,e,a0,a1){var s,r,q,p,o,n,m,l,k,j,i,h,g,f=b.i(1)!==0
if(a===10){s=b.i(2)
if(!(s<4))return A.d(B.c,s)
r=B.c[s]}else r=null
q=f?3:2
p=b.O()+q
s=r==null
o=s?a0+a1:2*(r+1)
if(p-1>B.b.T(b.b-b.c,Math.max(1,o)))throw A.b(B.vf)
n=A.c([new A.h(A.y(b,a0,e),A.y(b,a1,d))],t.n)
for(m=d+7,l=e+7;n.length<p;){k=B.a.gM(n)
if(s){j=b.i(a0)
i=Math.min(16,Math.max(1,B.b.t(l,8)))
if(j>=e+i*2)A.k(B.j)
h=b.i(a1)
g=Math.min(16,Math.max(1,B.b.t(m,8)))
if(h>=d+g*2)A.k(B.j)
B.a.k(n,new A.h(j-i,h-g))}else{if(b.i(1)!==0){j=b.i(a0)
i=Math.min(16,Math.max(1,B.b.t(l,8)))
if(j>=e+i*2)A.k(B.j)
j-=i}else{i=b.i(r)
i=(i&1)===0?i>>>1:-(i+1>>>1)
j=k.a+i}i=Math.min(16,Math.max(1,B.b.t(l,8)))
if(!(j>=-i&&j<e+i))A.k(B.cv)
if(b.i(1)!==0){h=b.i(a1)
i=Math.min(16,Math.max(1,B.b.t(m,8)))
if(h>=d+i*2)A.k(B.j)
h-=i}else{i=b.i(r)
i=(i&1)===0?i>>>1:-(i+1>>>1)
h=k.b+i}i=Math.min(16,Math.max(1,B.b.t(m,8)))
if(!(h>=-i&&h<d+i))A.k(B.cv)
B.a.k(n,new A.h(j,h))}}return new A.af(A.S(n,t.i),f,c,!0)},
bj(a,b,c,d,e,f){var s,r,q,p,o,n,m,l=a.i(2)
if(!(l<4))return A.d(B.c,l)
s=B.c[l]
r=A.c([new A.h(A.y(a,e,d),A.y(a,f,c))],t.n)
for(l=d+7,q=c+7;r.length<b;){p=B.a.gM(r)
o=a.i(s)
o=(o&1)===0?o>>>1:-(o+1>>>1)
o=p.a+o
n=a.i(s)
n=(n&1)===0?n>>>1:-(n+1>>>1)
n=p.b+n
m=Math.min(16,Math.max(1,B.b.t(l,8)))
if(o>=-m&&o<d+m){m=Math.min(16,Math.max(1,B.b.t(q,8)))
m=!(n>=-m&&n<c+m)}else m=!0
if(m)A.k(B.j)
B.a.k(r,new A.h(o,n))}return r},
eb(a){var s,r,q,p,o,n,m,l,k,j,i=a.a
if(!(i===B.O||i===B.P))throw A.b(B.th)
i=a.b
if(i<1||i>256)throw A.b(B.td)
s=a.c
if(s<1||s>256)throw A.b(B.tE)
r=a.d
q=r.length
if(q===0||q>64)throw A.b(B.tA)
p=A.a4(t.S)
for(o=a.e,n=0;n<q;++n){m=r[n]
if(A.O(o))l=A.cE(o,m)!=null
else l=m>=0&&m<J.J(A.di(o))
if(!l||!p.k(0,m))throw A.b(B.rY)}A.jR(a.f,q,"background")
A.lm(a.r,q,Math.max(i,s))
for(r=a.w,k=A.q(r),j=k.j("x(1)").a(new A.i6()),r=B.a.gD(r),k=new A.bx(r,j,k.j("bx<1>"));k.p();)A.jQ(r.gu(),i,s,o,q)}}
A.hP.prototype={
$1(a){return t.A.a(a).b},
$S:6}
A.hQ.prototype={
$1(a){var s,r,q,p,o,n,m,l,k=this,j=k.d,i=k.f,h=k.b,g=j.d2(k.e,k.a.a,i,h.a,a)
if(g.length<2)return
s=A.ew(B.a.gM(i),B.a.gA(g))
s.toString
r=k.r
q=k.w
p=k.x
o=k.y
n=j.dh(g,s,h.a,r,q,a,p,o)
m=j.c_(g,i,h.a,r,q,k.z,h.b,h.c,r.c,r.b,p,o)
j=n.d
if(j>=m.d)return
i=k.c
l=i.a
if(l==null||j<l.b.d)i.a=new A.dM(g,n)},
$S:40}
A.hY.prototype={
$1(a){var s,r,q=this.a,p=q.l(0,a)
if(p!=null)return p
s=this.b
r=s.length
B.a.k(s,a)
q.n(0,a,r)
return r},
$S:0}
A.hZ.prototype={
$0(){var s,r,q=this,p=q.a.i(q.b),o=q.c,n=A.O(o)?A.bq(o).length:J.J(A.di(o))
if(p>=n){s="Color reference "+p+" is outside "+o.b
A.k(A.ar(s))
A.k(A.az(s))}r=A.O(o)?A.ju(o,p):p
return q.d.$1(r)},
$S:16}
A.i_.prototype={
$0(){return this.a.i(1)!==0?this.b.$0():null},
$S:52}
A.hX.prototype={
$1(a){var s=this
A.jQ(a,s.a,s.b,s.c,s.d.length)
B.a.k(s.e,a)
if(!(a instanceof A.aK))B.a.k(s.f,a)},
$S:21}
A.i9.prototype={
$2(a,b){var s=t.D
s.a(a)
s.a(b)
return B.b.B(a.d,b.d)},
$S:3}
A.hJ.prototype={
$2(a,b){var s=t.D
s.a(a)
s.a(b)
return B.b.B(a.d,b.d)},
$S:3}
A.hR.prototype={
$2(a,b){var s=t.D
s.a(a)
s.a(b)
return B.b.B(a.d,b.d)},
$S:3}
A.hS.prototype={
$1(a){return t.A.a(a).b},
$S:6}
A.hH.prototype={
$1(a){return t.eb.a(a).c},
$S:43}
A.hI.prototype={
$2(a,b){var s=t.D
s.a(a)
s.a(b)
return B.b.B(a.d,b.d)},
$S:3}
A.hK.prototype={
$2(a,b){var s=t.D
s.a(a)
s.a(b)
return B.b.B(a.d,b.d)},
$S:3}
A.hT.prototype={
$1(a){return A.bt(A.u(a))>=B.b.F(1,this.b)},
$S:4}
A.hO.prototype={
$1(a){var s
t.i.a(a)
s=this.a.a
return new A.h(a.a-s[2],a.b-s[3])},
$S:9}
A.hN.prototype={
$2(a,b){var s=t.D
s.a(a)
s.a(b)
return B.b.B(a.d,b.d)},
$S:3}
A.hL.prototype={
$2(a,b){var s=t.D
s.a(a)
s.a(b)
return B.b.B(a.d,b.d)},
$S:3}
A.hM.prototype={
$2(a,b){var s=t.D
s.a(a)
s.a(b)
return B.b.B(a.d,b.d)},
$S:3}
A.hV.prototype={
$1(a){return this.a?a.b:a.a},
$S:45}
A.hU.prototype={
$1(a){return!J.ah(this.a.$1(t.A.a(a).a),this.b)},
$S:6}
A.i2.prototype={
$1(a){this.a.a2(A.bd(a,!1),1)
return new A.be(this.b,null,null,A.c([a],t.d))},
$S:46}
A.i1.prototype={
$1(a){var s
t.C.a(a)
s=this.a
if(s.length+a.length>this.b)throw A.b(B.tQ)
B.a.C(s,a)
B.a.C(this.c,a)},
$S:47}
A.i0.prototype={
$1(a){return new A.R(t.i.a(a),this.a,!0)},
$S:48}
A.hW.prototype={
$1(a){var s
t.i.a(a)
s=this.a
return new A.h(s.a+a.a,s.b+a.b)},
$S:9}
A.i6.prototype={
$1(a){return t.A.a(a).b},
$S:6}
A.i8.prototype={
$1(a){if(!A.bJ(a.a,this.a)||!A.bJ(a.b,this.b))throw A.b(B.i)},
$S:49}
A.i7.prototype={
$1(a){return t.A.a(a).b},
$S:6}
A.i5.prototype={
$2(a,b){return new A.h(b.a-a.a,b.b-a.b)},
$S:50}
A.i3.prototype={
$1(a){return t.A.a(a).b},
$S:6}
A.i4.prototype={
$1(a){return t.A.a(a).b},
$S:6}
A.iz.prototype={}
A.be.prototype={}
A.f3.prototype={}
A.I.prototype={
h(a,b){var s,r,q,p,o,n,m=this
if(b<0||b>32||a<0)throw A.b(B.tg)
if(b<32&&a>=B.b.P(1,b))throw A.b(B.t2)
for(s=m.a,r=a,q=b;q>0;){p=m.c
o=Math.min(8-p,q)
n=B.b.P(1,o)
n=(m.b|B.b.P((r&n-1)>>>0,p))>>>0
m.b=n
r=B.b.ai(r,o)
p+=o
m.c=p
m.d+=o
q-=o
if(p===8){B.a.k(s,n)
m.c=m.b=0}}},
R(a){var s=this
if(a<0)throw A.b(B.tu)
if(a<=3){s.h(0,1)
s.h(a,2)}else if(a<=19){s.h(1,2)
s.h(a-4,4)}else if(a<=275){s.h(3,3)
s.h(a-20,8)}else{s.h(7,3)
s.a9(a)}},
a9(a){var s,r,q=a
do{s=q&127
q=B.b.I(q,7)
r=q!==0
this.h(r?s|128:s,8)}while(r)},
eQ(a){var s,r
for(s=a.length,r=0;r<s;++r)this.h(a[r],8)},
ah(a){var s,r,q,p=A.lP(a.aE(),a.d)
for(s=p.b;r=s-p.c,r>0;){q=Math.min(32,r)
this.h(p.i(q),q)}},
aE(){var s=A.n(this.a,t.S)
if(this.c!==0)B.a.k(s,this.b)
return new Uint8Array(A.aD(s))}}
A.j_.prototype={
i(a){var s,r,q,p,o,n,m=this
if(a<0||a>32||m.c+a>m.b)throw A.b(B.aU)
for(s=m.a,r=s.length,q=0,p=0;p<a;++p){o=m.c
n=o>>>3
if(!(n<r))return A.d(s,n)
q=(q|B.b.F(s[n]>>>(o&7)&1,p))>>>0
m.c=o+1}return q},
O(){var s,r=this
if(r.i(1)===0)return r.i(2)
if(r.i(1)===0)return r.i(4)+4
if(r.i(1)===0)return r.i(8)+20
s=r.eJ()
if(s<=275)throw A.b(B.u4)
return s},
eJ(){var s,r,q,p,o
for(s=0,r=0,q=0;q<5;++q){p=this.i(8)
o=p&127
s=(s|B.b.F(o,r))>>>0
if((p&128)===0){if(q>0&&o===0)throw A.b(B.tT)
return s}r+=7}throw A.b(B.tY)},
eI(a){var s,r,q=B.b.t(this.b-this.c,8)
if(a>q)throw A.b(B.aU)
s=J.jn(a,t.S)
for(r=0;r<a;++r)s[r]=this.i(8)
return new Uint8Array(A.aD(s))},
eq(){var s=this.c&7
if(s===0)return
if(this.i(8-s)!==0)throw A.b(B.tH)}}
A.j0.prototype={
ao(){var s=this.b,r=this.a
if(s>=r.length)throw A.b(B.cu)
this.b=s+1
return r[s]},
eK(){var s,r,q,p,o
for(s=0,r=0,q=0;q<5;++q){p=this.ao()
o=p&127
s=(s|B.b.F(o,r))>>>0
if((p&128)===0){if(q>0&&o===0)throw A.b(B.tN)
return s}r+=7}throw A.b(B.uj)}}
A.e6.prototype={
H(a,b){var s,r,q,p,o,n=this
if(b==null)return!1
if(n===b)return!0
if(!(b instanceof A.e6)||b.r!==n.r||b.a!==n.a||b.b!==n.b||b.c!==n.c||b.d!==n.d||b.e!=n.e||b.f.length!==n.f.length)return!1
for(s=n.f,r=s.length,q=b.f,p=q.length,o=0;o<r;++o){if(!(o<p))return A.d(q,o)
if(q[o]!==s[o])return!1}return!0},
gL(a){return this.r}}
A.f4.prototype={}
A.bL.prototype={
U(){return"MCOImageV4Mode."+this.b}}
A.h.prototype={
H(a,b){if(b==null)return!1
return b instanceof A.h&&b.a===this.a&&b.b===this.b},
gL(a){return A.cd(this.a,this.b,B.e,B.e,B.e,B.e)}}
A.aW.prototype={
bx(a,b,c){var s=a===B.I?this.a:A.k2(a),r=b===B.I?this.b:A.k2(b)
return new A.aW(s,r,c==null?this.c:c)},
aQ(a){return this.bx(a,B.I,null)},
aR(a){return this.bx(B.I,a,null)},
bw(a){return this.bx(B.I,B.I,a)},
H(a,b){if(b==null)return!1
return b instanceof A.aW&&b.a==this.a&&b.b==this.b&&b.c===this.c},
gL(a){return A.cd(this.a,this.b,this.c,B.e,B.e,B.e)}}
A.E.prototype={}
A.R.prototype={
X(a,b){var s=this.c
return new A.R(new A.h(s.a+a,s.b+b),this.a,this.b)},
Y(a){return new A.R(this.c,a,this.b)}}
A.ae.prototype={
X(a,b){var s=this,r=s.c,q=s.d
return new A.ae(new A.h(r.a+a,r.b+b),new A.h(q.a+a,q.b+b),s.a,s.b)},
Y(a){return new A.ae(this.c,this.d,a,this.b)}}
A.cG.prototype={}
A.aA.prototype={
X(a,b){var s=this,r=s.c,q=s.d,p=s.e
return new A.aA(new A.h(r.a+a,r.b+b),new A.h(q.a+a,q.b+b),new A.h(p.a+a,p.b+b),s.a,s.b)},
Y(a){var s=this
return new A.aA(s.c,s.d,s.e,a,s.b)}}
A.ai.prototype={
X(a,b){var s=this,r=s.c,q=s.d,p=s.e
return new A.ai(new A.h(r.a+a,r.b+b),new A.h(q.a+a,q.b+b),new A.h(p.a+a,p.b+b),s.a,s.b)},
Y(a){var s=this
return new A.ai(s.c,s.d,s.e,a,s.b)}}
A.af.prototype={
X(a,b){var s=this,r=s.c,q=A.q(r),p=q.j("r<1,h>")
r=A.n(new A.r(r,q.j("h(1)").a(new A.ic(a,b)),p),p.j("p.E"))
return new A.af(A.S(r,t.i),s.d,s.a,s.b)},
Y(a){return new A.af(A.S(this.c,t.i),this.d,a,this.b)}}
A.ic.prototype={
$1(a){t.i.a(a)
return new A.h(a.a+this.a,a.b+this.b)},
$S:9}
A.as.prototype={
X(a,b){var s=this,r=s.c,q=s.d
return new A.as(new A.h(r.a+a,r.b+b),new A.h(q.a+a,q.b+b),s.e,s.f,s.a,s.b)},
Y(a){var s=this
return new A.as(s.c,s.d,s.e,s.f,a,s.b)}}
A.bM.prototype={
U(){return"MCOImageV4TextAlign."+this.b}}
A.aL.prototype={
cs(a,b){var s=this,r=a==null?s.c:a,q=b==null?s.a:b
return new A.aL(r,s.d,s.e,s.f,s.r,q,s.b)},
ej(a){return this.cs(null,a)},
ei(a){return this.cs(a,null)},
X(a,b){var s=this.c
return this.ei(new A.h(s.a+a,s.b+b))},
Y(a){return this.ej(a)}}
A.aK.prototype={
X(a,b){var s=this
return A.ln(s.f,s.r,s.w,s.b,s.e,s.c+a,s.d+b)},
Y(a){return this}}
A.aJ.prototype={
X(a,b){var s=this.c,r=A.q(s),q=r.j("r<1,E>")
s=A.n(new A.r(s,r.j("E(1)").a(new A.ia(a,b)),q),q.j("p.E"))
return A.ez(s,this.a,this.b)},
Y(a){var s,r,q,p=this
if(a.H(0,p.a))return A.ez(p.c,a,p.b)
s=p.c
r=A.q(s)
q=r.j("r<1,E>")
s=A.n(new A.r(s,r.j("E(1)").a(new A.ib(a)),q),q.j("p.E"))
return A.ez(s,a,p.b)}}
A.ia.prototype={
$1(a){return t.A.a(a).X(this.a,this.b)},
$S:22}
A.ib.prototype={
$1(a){return t.A.a(a).Y(this.a)},
$S:22}
A.ey.prototype={}
A.f8.prototype={}
A.f6.prototype={}
A.j8.prototype={
$1(a){return A.m7(t.f.a(a))},
$S:14}
A.j6.prototype={
$1(a){return B.f.a_(A.aw(a))},
$S:53}
A.j7.prototype={
$1(a){return A.m7(t.f.a(a))},
$S:14}
A.jf.prototype={
$1(a){return A.qh(A.aP(a))},
$S:10}
A.jg.prototype={
$1(a){return A.m6(A.aP(a),null)},
$S:10}
A.jh.prototype={
$2(a,b){return A.m6(A.aP(a),A.u(A.lS(b)))},
$S:55};(function aliases(){var s=J.bE.prototype
s.cI=s.q})();(function installTearOffs(){var s=hunkHelpers._static_2,r=hunkHelpers._static_1,q=hunkHelpers.installStaticTearOff,p=hunkHelpers._instance_1u
s(J,"pQ","n7",56)
r(A,"qf","pH",15)
q(A,"qA",2,null,["$1$2","$2"],["md",function(a,b){return A.md(a,b,t.o)}],57,0)
r(A,"qC","oy",58)
s(A,"qD","p8",59)
q(A,"qB",3,null,["$3"],["o9"],2,0)
r(A,"kb","kH",0)
p(A.f2.prototype,"geg","eh",21)
r(A,"qI","q2",60)
r(A,"mk","qm",61)
r(A,"qJ","aZ",41)})();(function inheritance(){var s=hunkHelpers.mixin,r=hunkHelpers.inherit,q=hunkHelpers.inheritMany
r(A.D,null)
q(A.D,[A.jp,J.em,A.dy,J.c4,A.Q,A.Z,A.it,A.m,A.P,A.bx,A.cg,A.d5,A.dE,A.c7,A.bR,A.T,A.cJ,A.cw,A.cj,A.bQ,A.ap,A.iu,A.is,A.ak,A.fd,A.de,A.df,A.dd,A.iy,A.iK,A.b7,A.eV,A.eZ,A.bB,A.eY,A.dH,A.e0,A.cv,A.eg,A.iE,A.iO,A.iL,A.c6,A.eT,A.eF,A.dz,A.iA,A.d6,A.b6,A.dv,A.eI,A.bh,A.iB,A.a,A.f5,A.ec,A.dI,A.iH,A.cO,A.iG,A.eS,A.dF,A.dG,A.ix,A.b8,A.dW,A.al,A.iP,A.H,A.eC,A.il,A.eB,A.aM,A.eD,A.et,A.b1,A.fj,A.aU,A.fk,A.bZ,A.e4,A.iU,A.cp,A.f0,A.cT,A.bX,A.cS,A.e3,A.e2,A.iV,A.iW,A.bj,A.f1,A.e5,A.bY,A.bW,A.cn,A.C,A.av,A.iX,A.aC,A.f_,A.bb,A.bC,A.iT,A.iS,A.cU,A.co,A.bc,A.e1,A.iY,A.bl,A.ag,A.iR,A.f2,A.cq,A.hF,A.iz,A.be,A.f3,A.I,A.j_,A.j0,A.e6,A.f4,A.h,A.aW,A.E,A.ey,A.f8,A.f6])
q(J.em,[J.eo,J.d7,J.d9,J.cB,J.cC,J.cA,J.c8])
q(J.d9,[J.bE,J.o,A.cb,A.du])
q(J.bE,[J.eG,J.ch,J.bp])
r(J.en,A.dy)
r(J.f9,J.o)
q(J.cA,[J.cz,J.d8])
q(A.Q,[A.c9,A.dB,A.eq,A.eP,A.eJ,A.eU,A.db,A.ea,A.bg,A.dD,A.eO,A.cM,A.ef])
r(A.cN,A.Z)
r(A.d_,A.cN)
q(A.m,[A.G,A.a3,A.cf,A.by,A.ci,A.bU,A.bO])
q(A.G,[A.p,A.d4,A.Y,A.b4,A.dc])
q(A.p,[A.bi,A.r,A.eX])
r(A.d3,A.cf)
q(A.T,[A.aO,A.cm,A.b9])
q(A.aO,[A.bT,A.bz,A.ba,A.dM,A.dN,A.dO,A.dP,A.bA])
q(A.cm,[A.B,A.cP])
q(A.b9,[A.dQ,A.am,A.dR,A.dS,A.dT,A.dU])
r(A.cR,A.cJ)
r(A.dC,A.cR)
r(A.d0,A.dC)
q(A.cw,[A.c5,A.b2])
q(A.bQ,[A.d1,A.dV])
r(A.d2,A.d1)
q(A.ap,[A.el,A.ed,A.ee,A.eM,A.jb,A.jd,A.ih,A.id,A.ie,A.im,A.io,A.ip,A.fh,A.fG,A.hl,A.fp,A.hq,A.hr,A.hs,A.ht,A.hu,A.hv,A.hw,A.hx,A.hy,A.hn,A.ho,A.fz,A.fA,A.fB,A.fC,A.fD,A.fE,A.fx,A.fy,A.fU,A.h_,A.fY,A.hg,A.fV,A.fW,A.fq,A.fl,A.fw,A.hA,A.fT,A.fF,A.h8,A.h9,A.hP,A.hQ,A.hY,A.hX,A.hS,A.hH,A.hT,A.hO,A.hV,A.hU,A.i2,A.i1,A.i0,A.hW,A.i6,A.i8,A.i7,A.i3,A.i4,A.ic,A.ia,A.ib,A.j8,A.j6,A.j7,A.jf,A.jg])
r(A.cx,A.el)
r(A.dw,A.dB)
q(A.eM,[A.eL,A.cu])
q(A.ak,[A.b3,A.eW])
q(A.ee,[A.fa,A.jc,A.fe,A.ir,A.iF,A.ik,A.fH,A.fX,A.h4,A.hk,A.ha,A.hb,A.fR,A.fS,A.hB,A.hC,A.h1,A.h2,A.fn,A.fo,A.fu,A.fL,A.fM,A.fN,A.fO,A.fI,A.fJ,A.fK,A.h6,A.h7,A.hf,A.i9,A.hJ,A.hR,A.hI,A.hK,A.hN,A.hL,A.hM,A.i5,A.jh])
r(A.da,A.b3)
q(A.du,[A.eE,A.bN])
r(A.dK,A.bN)
r(A.dL,A.dK)
r(A.dt,A.dL)
r(A.cc,A.dt)
r(A.cQ,A.eU)
r(A.ck,A.dV)
q(A.ed,[A.iN,A.iM,A.ij,A.ii,A.fi,A.fg,A.he,A.hp,A.fr,A.h0,A.fm,A.fQ,A.fZ,A.fs,A.hh,A.hi,A.hj,A.hZ,A.i_])
q(A.cv,[A.ei,A.er])
r(A.es,A.db)
q(A.eg,[A.fc,A.fb,A.iw,A.eR])
r(A.iD,A.iE)
r(A.eQ,A.ei)
q(A.bg,[A.cL,A.ek])
q(A.eT,[A.dJ,A.aX,A.a8,A.aj,A.aB,A.cI,A.a0,A.aS,A.bP,A.dh,A.aV,A.a5,A.bk,A.bL,A.bM])
q(A.aU,[A.i,A.f,A.dj])
q(A.E,[A.R,A.ae,A.cG,A.af,A.as,A.aL,A.aK,A.aJ])
q(A.cG,[A.aA,A.ai])
s(A.cN,A.bR)
s(A.dK,A.Z)
s(A.dL,A.c7)
s(A.cR,A.e0)})()
var v={G:typeof self!="undefined"?self:globalThis,typeUniverse:{eC:new Map(),tR:{},eT:{},tPV:{},sEA:[]},mangledGlobalNames:{e:"int",c1:"double",an:"num",z:"String",x:"bool",dv:"Null",j:"List",D:"Object",a_:"Map",aT:"JSObject"},mangledNames:{},types:["e(e)","e(e,e)","~(ag,j<e>,e)","e(I,I)","x(e)","e(aC,aC)","x(E)","a_<e,e>()","j<e>()","h(h)","z(z)","~(D?,D?)","@()","~()","E(@)","@(@)","e()","~(e,e)","e(C,C)","j<C>(av)","e(bb,bb)","~(E)","E(E)","~({commonBlockHeader!x,compactGeometry!x,deltaGeometry!x,hybridCommonHeader!x,sharedLocalPalette!x})","~(@,@)","@(@,z)","z(e)","j<e>(j<e>)","cT()","j<e>(m<e>)","j<bZ>()","+foregroundColors,segments(j<e>,j<cp>)()","~(j<e>)","x(j<e>)","x(aM)","j<a>()","a(e)","@(z)","e(b1,b1)","~(b1?)","~(x)","h(D?)","e(bc)","h(R)","~(aB)","e?(aW)","be(E)","~(j<E>)","R(h)","~(h)","h(h,h)","aM()","e?()","e(@)","~(aM,e)","z(z,c1)","e(@,@)","0^(0^,0^)<an>","z(al)","e(b8,b8)","j<e>(h)","a_<z,D?>(E)","aj(aM)"],interceptorsByTag:null,leafTags:null,arrayRti:Symbol("$ti"),rttc:{"2;":(a,b)=>c=>c instanceof A.bT&&a.b(c.a)&&b.b(c.b),"2;bitCost,descriptor":(a,b)=>c=>c instanceof A.bz&&a.b(c.a)&&b.b(c.b),"2;descriptor,length":(a,b)=>c=>c instanceof A.ba&&a.b(c.a)&&b.b(c.b),"2;figures,writer":(a,b)=>c=>c instanceof A.dM&&a.b(c.a)&&b.b(c.b),"2;foregroundColors,segments":(a,b)=>c=>c instanceof A.dN&&a.b(c.a)&&b.b(c.b),"2;height,width":(a,b)=>c=>c instanceof A.dO&&a.b(c.a)&&b.b(c.b),"2;magnitude,negative":(a,b)=>c=>c instanceof A.dP&&a.b(c.a)&&b.b(c.b),"2;max,min":(a,b)=>c=>c instanceof A.bA&&a.b(c.a)&&b.b(c.b),"3;":(a,b,c)=>d=>d instanceof A.B&&a.b(d.a)&&b.b(d.b)&&c.b(d.c),"3;first,second,swapped":(a,b,c)=>d=>d instanceof A.cP&&a.b(d.a)&&b.b(d.b)&&c.b(d.c),"4;":a=>b=>b instanceof A.dQ&&A.e7(a,b.a),"4;commonBlockHeader,deltaGeometry,hybridCommonHeader,sharedLocalPalette":a=>b=>b instanceof A.am&&A.e7(a,b.a),"4;height,width,x,y":a=>b=>b instanceof A.dR&&A.e7(a,b.a),"5;":a=>b=>b instanceof A.dS&&A.e7(a,b.a),"6;byteLength,commonBlockHeader,compactGeometry,deltaGeometry,hybridCommonHeader,sharedLocalPalette":a=>b=>b instanceof A.dT&&A.e7(a,b.a),"7;":a=>b=>b instanceof A.dU&&A.e7(a,b.a)}}
A.pq(v.typeUniverse,JSON.parse('{"eG":"bE","ch":"bE","bp":"bE","qR":"cb","eo":{"x":[],"au":[]},"d7":{"au":[]},"d9":{"aT":[]},"bE":{"aT":[]},"o":{"j":["1"],"G":["1"],"aT":[],"m":["1"]},"en":{"dy":[]},"f9":{"o":["1"],"j":["1"],"G":["1"],"aT":[],"m":["1"]},"c4":{"V":["1"]},"cA":{"c1":[],"an":[],"b0":["an"]},"cz":{"c1":[],"e":[],"an":[],"b0":["an"],"au":[]},"d8":{"c1":[],"an":[],"b0":["an"],"au":[]},"c8":{"z":[],"b0":["z"],"ls":[],"au":[]},"c9":{"Q":[]},"d_":{"Z":["e"],"bR":["e"],"j":["e"],"G":["e"],"m":["e"],"Z.E":"e","bR.E":"e"},"G":{"m":["1"]},"p":{"G":["1"],"m":["1"]},"bi":{"p":["1"],"G":["1"],"m":["1"],"p.E":"1","m.E":"1"},"P":{"V":["1"]},"r":{"p":["2"],"G":["2"],"m":["2"],"p.E":"2","m.E":"2"},"a3":{"m":["1"],"m.E":"1"},"bx":{"V":["1"]},"cf":{"m":["1"],"m.E":"1"},"d3":{"cf":["1"],"G":["1"],"m":["1"],"m.E":"1"},"cg":{"V":["1"]},"d4":{"G":["1"],"m":["1"],"m.E":"1"},"d5":{"V":["1"]},"by":{"m":["1"],"m.E":"1"},"dE":{"V":["1"]},"cN":{"Z":["1"],"bR":["1"],"j":["1"],"G":["1"],"m":["1"]},"bT":{"aO":[],"T":[]},"bz":{"aO":[],"T":[]},"ba":{"aO":[],"T":[]},"dM":{"aO":[],"T":[]},"dN":{"aO":[],"T":[]},"dO":{"aO":[],"T":[]},"dP":{"aO":[],"T":[]},"bA":{"aO":[],"T":[]},"B":{"cm":[],"T":[]},"cP":{"cm":[],"T":[]},"dQ":{"b9":[],"T":[]},"am":{"b9":[],"T":[]},"dR":{"b9":[],"T":[]},"dS":{"b9":[],"T":[]},"dT":{"b9":[],"T":[]},"dU":{"b9":[],"T":[]},"d0":{"dC":["1","2"],"cR":["1","2"],"cJ":["1","2"],"e0":["1","2"],"a_":["1","2"]},"cw":{"a_":["1","2"]},"c5":{"cw":["1","2"],"a_":["1","2"]},"ci":{"m":["1"],"m.E":"1"},"cj":{"V":["1"]},"b2":{"cw":["1","2"],"a_":["1","2"]},"d1":{"bQ":["1"],"eK":["1"],"G":["1"],"m":["1"]},"d2":{"d1":["1"],"bQ":["1"],"eK":["1"],"G":["1"],"m":["1"]},"el":{"ap":[],"bn":[]},"cx":{"ap":[],"bn":[]},"dw":{"Q":[]},"eq":{"Q":[]},"eP":{"Q":[]},"ap":{"bn":[]},"ed":{"ap":[],"bn":[]},"ee":{"ap":[],"bn":[]},"eM":{"ap":[],"bn":[]},"eL":{"ap":[],"bn":[]},"cu":{"ap":[],"bn":[]},"eJ":{"Q":[]},"b3":{"ak":["1","2"],"jr":["1","2"],"a_":["1","2"],"ak.K":"1","ak.V":"2"},"Y":{"G":["1"],"m":["1"],"m.E":"1"},"de":{"V":["1"]},"b4":{"G":["1"],"m":["1"],"m.E":"1"},"df":{"V":["1"]},"dc":{"G":["b6<1,2>"],"m":["b6<1,2>"],"m.E":"b6<1,2>"},"dd":{"V":["b6<1,2>"]},"da":{"b3":["1","2"],"ak":["1","2"],"jr":["1","2"],"a_":["1","2"],"ak.K":"1","ak.V":"2"},"aO":{"T":[]},"cm":{"T":[]},"b9":{"T":[]},"cb":{"aT":[],"au":[]},"du":{"aT":[]},"eE":{"aT":[],"au":[]},"bN":{"ep":["1"],"aT":[]},"dt":{"Z":["e"],"bN":["e"],"j":["e"],"ep":["e"],"G":["e"],"aT":[],"m":["e"],"c7":["e"]},"cc":{"jY":[],"Z":["e"],"bN":["e"],"j":["e"],"ep":["e"],"G":["e"],"aT":[],"m":["e"],"c7":["e"],"au":[],"Z.E":"e","c7.E":"e"},"eU":{"Q":[]},"cQ":{"Q":[]},"bB":{"V":["1"]},"bU":{"m":["1"],"m.E":"1"},"ck":{"bQ":["1"],"eK":["1"],"G":["1"],"m":["1"]},"dH":{"V":["1"]},"Z":{"j":["1"],"G":["1"],"m":["1"]},"ak":{"a_":["1","2"]},"cJ":{"a_":["1","2"]},"dC":{"cR":["1","2"],"cJ":["1","2"],"e0":["1","2"],"a_":["1","2"]},"bQ":{"eK":["1"],"G":["1"],"m":["1"]},"dV":{"bQ":["1"],"eK":["1"],"G":["1"],"m":["1"]},"eW":{"ak":["z","@"],"a_":["z","@"],"ak.K":"z","ak.V":"@"},"eX":{"p":["z"],"G":["z"],"m":["z"],"p.E":"z","m.E":"z"},"ei":{"cv":["z","j<e>"]},"db":{"Q":[]},"es":{"Q":[]},"er":{"cv":["D?","z"]},"eQ":{"cv":["z","j<e>"]},"c6":{"b0":["c6"]},"c1":{"an":[],"b0":["an"]},"e":{"an":[],"b0":["an"]},"j":{"G":["1"],"m":["1"]},"an":{"b0":["an"]},"z":{"b0":["z"],"ls":[]},"eT":{"aq":[]},"ea":{"Q":[]},"dB":{"Q":[]},"bg":{"Q":[]},"cL":{"Q":[]},"ek":{"Q":[]},"dD":{"Q":[]},"eO":{"Q":[]},"cM":{"Q":[]},"ef":{"Q":[]},"eF":{"Q":[]},"dz":{"Q":[]},"bO":{"m":["e"],"m.E":"e"},"eI":{"V":["e"]},"bh":{"p2":[]},"dJ":{"aq":[]},"aX":{"aq":[]},"a8":{"aq":[]},"aj":{"aq":[]},"aB":{"aq":[]},"cI":{"aq":[]},"a0":{"aq":[]},"bP":{"aq":[]},"aS":{"aq":[]},"dh":{"aq":[]},"aV":{"aq":[]},"a5":{"aq":[]},"bk":{"aq":[]},"bL":{"aq":[]},"R":{"E":[]},"bM":{"aq":[]},"ae":{"E":[]},"cG":{"E":[]},"aA":{"E":[]},"ai":{"E":[]},"af":{"E":[]},"as":{"E":[]},"aL":{"E":[]},"aK":{"E":[]},"aJ":{"E":[]},"jY":{"j":["e"],"G":["e"],"m":["e"]}}'))
A.pp(v.typeUniverse,JSON.parse('{"G":1,"cN":1,"bN":1,"dV":1,"eg":2}'))
var u={j:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~"',h:"Direct bitplanes require a grayscale or dynamic profile",l:"Direct row-delta requires a grayscale or dynamic profile",c:"MCOimg v3 algorithm cannot use a shared region palette"}
var t=(function rtii(){var s=A.a2
return{e8:s("d_"),bz:s("a"),gc:s("b0<@>"),df:s("c6"),gw:s("G<@>"),U:s("b1"),bU:s("Q"),Z:s("bn"),E:s("b2<e,e>"),hf:s("m<@>"),l:s("m<e>"),O:s("o<a>"),I:s("o<j<C>>"),dX:s("o<j<bc>>"),q:s("o<j<e>>"),c5:s("o<j<dG?>>"),H:s("o<a5>"),M:s("o<R>"),d:s("o<E>"),n:s("o<h>"),J:s("o<aB>"),b9:s("o<+bitCost,descriptor(e,e)>"),dl:s("o<+commonBlockHeader,deltaGeometry,hybridCommonHeader,sharedLocalPalette(x,x,x,x)>"),ff:s("o<bP>"),s:s("o<z>"),eZ:s("o<b8>"),F:s("o<al>"),dG:s("o<bj>"),cD:s("o<e1>"),_:s("o<C>"),gu:s("o<cS>"),r:s("o<bX>"),dW:s("o<e4>"),fR:s("o<cU>"),d1:s("o<bb>"),m:s("o<aC>"),P:s("o<co>"),dy:s("o<av>"),gS:s("o<f1>"),do:s("o<e5>"),g6:s("o<bZ>"),k:s("o<bc>"),dc:s("o<cp>"),p:s("o<I>"),u:s("o<x>"),gn:s("o<@>"),t:s("o<e>"),e3:s("o<dF?>"),eH:s("o<dG?>"),a:s("o<C?>"),T:s("d7"),x:s("aT"),cj:s("bp"),aU:s("ep<@>"),fA:s("j<j<C>>"),aG:s("j<j<e>>"),bK:s("j<R>"),C:s("j<E>"),v:s("j<h>"),gd:s("j<b8>"),bk:s("j<al>"),G:s("j<C>"),fW:s("j<C>(av)"),cK:s("j<cS>"),Y:s("j<cU>"),ei:s("j<bb>"),bh:s("j<bZ>"),fV:s("j<bc>"),z:s("j<x>"),j:s("j<@>"),L:s("j<e>"),eb:s("R"),dx:s("R(h)"),eC:s("ai"),A:s("E"),aR:s("aJ"),fO:s("ae"),eU:s("af"),i:s("h"),bq:s("h(h)"),ed:s("aA"),b8:s("bM"),bn:s("as"),c2:s("aj"),w:s("aM"),f:s("a_<@,@>"),W:s("a_<e,e>"),g8:s("r<h,R>"),eB:s("r<h,h>"),da:s("r<av,j<C>>"),bm:s("cc"),b:s("dv"),K:s("D"),gT:s("qS"),bQ:s("+()"),dg:s("+(j<e>,z)"),R:s("+(j<e>,e)"),Q:s("+foregroundColors,segments(j<e>,j<cp>)"),gI:s("+bitCost,descriptor(e,e)"),e9:s("+(e,e,e,x)"),dw:s("+(e,e,e,x,z)"),fL:s("+(j<e>,a0,x,x,x,x,e?)"),al:s("bO"),N:s("z"),fy:s("bi<aC>"),dm:s("au"),ak:s("ch"),e:s("by<C>"),fr:s("b8"),ej:s("al"),fB:s("bU<e2>"),ay:s("bj"),c:s("C"),di:s("cS"),fE:s("cT"),gf:s("cU"),B:s("bb"),V:s("aC"),f1:s("av"),ft:s("bc"),D:s("I"),y:s("x"),h:s("c1"),cp:s("@"),S:s("e"),bG:s("kq<dv>?"),an:s("aT?"),cy:s("j<j<e>>?"),be:s("j<C>?"),gb:s("j<bX>?"),d7:s("j<co>?"),bM:s("j<@>?"),eg:s("j<e>?"),cS:s("aj?"),X:s("D?"),dk:s("z?"),g:s("eY?"),gZ:s("e3?"),fx:s("co?"),fQ:s("x?"),fX:s("c1?"),h6:s("e?"),g_:s("e?()"),cg:s("an?"),o:s("an"),a_:s("~(ag,j<e>,e)"),cA:s("~(z,@)")}})();(function constants(){var s=hunkHelpers.makeConstList
B.md=J.em.prototype
B.a=J.o.prototype
B.b=J.cz.prototype
B.f=J.cA.prototype
B.q=J.c8.prototype
B.me=J.bp.prototype
B.mf=J.d9.prototype
B.b0=A.cc.prototype
B.cS=J.eG.prototype
B.b4=J.ch.prototype
B.d4=new A.cx(A.qA(),A.a2("cx<e>"))
B.d5=new A.d5(A.a2("d5<0&>"))
B.b7=function getTagFallback(o) {
  var s = Object.prototype.toString.call(o);
  return s.substring(8, s.length - 1);
}
B.d6=function() {
  var toStringFunction = Object.prototype.toString;
  function getTag(o) {
    var s = toStringFunction.call(o);
    return s.substring(8, s.length - 1);
  }
  function getUnknownTag(object, tag) {
    if (/^HTML[A-Z].*Element$/.test(tag)) {
      var name = toStringFunction.call(object);
      if (name == "[object Object]") return null;
      return "HTMLElement";
    }
  }
  function getUnknownTagGenericBrowser(object, tag) {
    if (object instanceof HTMLElement) return "HTMLElement";
    return getUnknownTag(object, tag);
  }
  function prototypeForTag(tag) {
    if (typeof window == "undefined") return null;
    if (typeof window[tag] == "undefined") return null;
    var constructor = window[tag];
    if (typeof constructor != "function") return null;
    return constructor.prototype;
  }
  function discriminator(tag) { return null; }
  var isBrowser = typeof HTMLElement == "function";
  return {
    getTag: getTag,
    getUnknownTag: isBrowser ? getUnknownTagGenericBrowser : getUnknownTag,
    prototypeForTag: prototypeForTag,
    discriminator: discriminator };
}
B.db=function(getTagFallback) {
  return function(hooks) {
    if (typeof navigator != "object") return hooks;
    var userAgent = navigator.userAgent;
    if (typeof userAgent != "string") return hooks;
    if (userAgent.indexOf("DumpRenderTree") >= 0) return hooks;
    if (userAgent.indexOf("Chrome") >= 0) {
      function confirm(p) {
        return typeof window == "object" && window[p] && window[p].name == p;
      }
      if (confirm("Window") && confirm("HTMLElement")) return hooks;
    }
    hooks.getTag = getTagFallback;
  };
}
B.d7=function(hooks) {
  if (typeof dartExperimentalFixupGetTag != "function") return hooks;
  hooks.getTag = dartExperimentalFixupGetTag(hooks.getTag);
}
B.da=function(hooks) {
  if (typeof navigator != "object") return hooks;
  var userAgent = navigator.userAgent;
  if (typeof userAgent != "string") return hooks;
  if (userAgent.indexOf("Firefox") == -1) return hooks;
  var getTag = hooks.getTag;
  var quickMap = {
    "BeforeUnloadEvent": "Event",
    "DataTransfer": "Clipboard",
    "GeoGeolocation": "Geolocation",
    "Location": "!Location",
    "WorkerMessageEvent": "MessageEvent",
    "XMLDocument": "!Document"};
  function getTagFirefox(o) {
    var tag = getTag(o);
    return quickMap[tag] || tag;
  }
  hooks.getTag = getTagFirefox;
}
B.d9=function(hooks) {
  if (typeof navigator != "object") return hooks;
  var userAgent = navigator.userAgent;
  if (typeof userAgent != "string") return hooks;
  if (userAgent.indexOf("Trident/") == -1) return hooks;
  var getTag = hooks.getTag;
  var quickMap = {
    "BeforeUnloadEvent": "Event",
    "DataTransfer": "Clipboard",
    "HTMLDDElement": "HTMLElement",
    "HTMLDTElement": "HTMLElement",
    "HTMLPhraseElement": "HTMLElement",
    "Position": "Geoposition"
  };
  function getTagIE(o) {
    var tag = getTag(o);
    var newTag = quickMap[tag];
    if (newTag) return newTag;
    if (tag == "Object") {
      if (window.DataView && (o instanceof window.DataView)) return "DataView";
    }
    return tag;
  }
  function prototypeForTagIE(tag) {
    var constructor = window[tag];
    if (constructor == null) return null;
    return constructor.prototype;
  }
  hooks.getTag = getTagIE;
  hooks.prototypeForTag = prototypeForTagIE;
}
B.d8=function(hooks) {
  var getTag = hooks.getTag;
  var prototypeForTag = hooks.prototypeForTag;
  function getTagFixed(o) {
    var tag = getTag(o);
    if (tag == "Document") {
      if (!!o.xmlVersion) return "!Document";
      return "!HTMLDocument";
    }
    return tag;
  }
  function prototypeForTagFixed(tag) {
    if (tag == "Document") return null;
    return prototypeForTag(tag);
  }
  hooks.getTag = getTagFixed;
  hooks.prototypeForTag = prototypeForTagFixed;
}
B.b8=function(hooks) { return hooks; }

B.H=new A.er()
B.S=new A.hF()
B.I=new A.D()
B.dc=new A.eF()
B.e=new A.it()
B.ak=new A.eQ()
B.al=new A.iw()
B.dd=new A.iB()
B.m=new A.a(4278190080)
B.k=new A.a(4294967295)
B.bD=new A.aS(0,"rawGlobal")
B.m6=new A.aS(1,"rawLocal")
B.m7=new A.aS(2,"rleLocal")
B.m8=new A.aS(3,"sparseBg")
B.m9=new A.aS(4,"regionsBg")
B.ma=new A.aS(5,"biColorMask")
B.mb=new A.aS(6,"rowDelta")
B.mc=new A.aS(7,"rowRepeat")
B.bE=new A.aS(8,"extended")
B.mg=new A.fb(null)
B.mh=new A.fc(null)
B.bF=s([0],t.t)
B.mj=s([0,1,2],t.t)
B.mH=s([103,109,104,100],t.t)
B.mK=s([104,109,116,105],t.t)
B.ny=s([1087,1085,32,1076],t.t)
B.oC=s([32,105,97,114],t.t)
B.p7=s([32,1090,1085,1076],t.t)
B.p8=s([32,1090,1085,1077],t.t)
B.pc=s([32,1090,49,1082],t.t)
B.pd=s([32,1090,50,55],t.t)
B.pr=s([32,115,116,109],t.t)
B.q2=s([32,53,48,49],t.t)
B.qg=s([32,97,101,110],t.t)
B.qk=s([32,98,100,97],t.t)
B.qn=s([32,117,116,99,109,114,108,111,105,101,97,115,110,118,112,233,106,98,100,103,104,102,113,121,231,224,107,50,120,49,53,122],t.t)
B.c=s([3,4,5,6],t.t)
B.l2=new A.a(4294038451)
B.ko=new A.a(4292324995)
B.jD=new A.a(4290479965)
B.iL=new A.a(4288373566)
B.hG=new A.a(4286335277)
B.fZ=new A.a(4284363551)
B.fd=new A.a(4282458390)
B.eE=new A.a(4280619275)
B.bw=new A.a(4292467161)
B.m3=new A.a(4294962661)
B.m2=new A.a(4294960595)
B.lZ=new A.a(4294957254)
B.lq=new A.a(4294495423)
B.l9=new A.a(4294229925)
B.kS=new A.a(4293638287)
B.kB=new A.a(4292913540)
B.kd=new A.a(4291991419)
B.aE=new A.a(4289967027)
B.lY=new A.a(4294956768)
B.m_=new A.a(4294958280)
B.m5=new A.a(4294963896)
B.k7=new A.a(4291685583)
B.k0=new A.a(4291423984)
B.k9=new A.a(4291747322)
B.kC=new A.a(4292924148)
B.kR=new A.a(4293578723)
B.bn=new A.a(4287269770)
B.kH=new A.a(4293189806)
B.k2=new A.a(4291479427)
B.jb=new A.a(4289374559)
B.ic=new A.a(4287204163)
B.hg=new A.a(4285362484)
B.fH=new A.a(4283651625)
B.f4=new A.a(4282006558)
B.eB=new A.a(4280493078)
B.bm=new A.a(4285493103)
B.m4=new A.a(4294963640)
B.m0=new A.a(4294959242)
B.lc=new A.a(4294232413)
B.kv=new A.a(4292718391)
B.jT=new A.a(4291072804)
B.iQ=new A.a(4288508184)
B.hs=new A.a(4285812751)
B.fu=new A.a(4282986504)
B.bh=new A.a(4283387727)
B.jA=new A.a(4290376680)
B.hW=new A.a(4286766543)
B.fA=new A.a(4283351989)
B.eI=new A.a(4280788119)
B.eq=new A.a(4279665785)
B.el=new A.a(4279133020)
B.ej=new A.a(4278731839)
B.ec=new A.a(4278396450)
B.ar=new A.a(4280558628)
B.la=new A.a(4294230184)
B.kM=new A.a(4293368700)
B.ki=new A.a(4292114007)
B.jx=new A.a(4290336318)
B.iD=new A.a(4288036141)
B.hp=new A.a(4285672226)
B.fD=new A.a(4283374616)
B.eL=new A.a(4281011725)
B.aM=new A.a(4294946979)
B.lt=new A.a(4294636520)
B.kZ=new A.a(4293911506)
B.kF=new A.a(4293054905)
B.kh=new A.a(4292067234)
B.jR=new A.a(4290947463)
B.ja=new A.a(4289368175)
B.ip=new A.a(4287460956)
B.hi=new A.a(4285488201)
B.bB=new A.a(4294941321)
B.m1=new A.a(4294959298)
B.lb=new A.a(4294230687)
B.kz=new A.a(4292846974)
B.jZ=new A.a(4291332450)
B.j8=new A.a(4289358665)
B.hV=new A.a(4286730298)
B.fU=new A.a(4284167466)
B.eZ=new A.a(4281671707)
B.aL=new A.a(4294923585)
B.bo=new A.a(4287466893)
B.bs=new A.a(4288980132)
B.at=new A.a(4284900966)
B.lz=new A.a(4294917924)
B.ly=new A.a(4294851101)
B.lx=new A.a(4294849558)
B.lw=new A.a(4294848270)
B.lv=new A.a(4294846727)
B.ac=new A.a(4294845440)
B.lr=new A.a(4294517504)
B.l8=new A.a(4294189824)
B.kX=new A.a(4293861888)
B.kP=new A.a(4293533952)
B.kI=new A.a(4293206273)
B.kA=new A.a(4292878337)
B.kr=new A.a(4292550401)
B.kk=new A.a(4292222721)
B.aI=new A.a(4291894785)
B.k1=new A.a(4291435777)
B.jS=new A.a(4290976769)
B.jF=new A.a(4290517761)
B.jr=new A.a(4290058753)
B.je=new A.a(4289534208)
B.j2=new A.a(4289075200)
B.iS=new A.a(4288616192)
B.iF=new A.a(4288157184)
B.bp=new A.a(4287698176)
B.ij=new A.a(4287370240)
B.i5=new A.a(4287042304)
B.hQ=new A.a(4286649088)
B.hF=new A.a(4286321152)
B.hw=new A.a(4285993217)
B.ho=new A.a(4285665281)
B.hd=new A.a(4285272065)
B.h9=new A.a(4284944129)
B.ab=new A.a(4284616193)
B.h0=new A.a(4284419585)
B.fW=new A.a(4284222721)
B.fQ=new A.a(4283960577)
B.fK=new A.a(4283763713)
B.fF=new A.a(4283567104)
B.fC=new A.a(4283370240)
B.fx=new A.a(4283108096)
B.fr=new A.a(4282911232)
B.bg=new A.a(4282714624)
B.aN=new A.a(4294947683)
B.lX=new A.a(4294947425)
B.lW=new A.a(4294947168)
B.lV=new A.a(4294946654)
B.lU=new A.a(4294946397)
B.lT=new A.a(4294946139)
B.lS=new A.a(4294945882)
B.lR=new A.a(4294945368)
B.lQ=new A.a(4294945111)
B.bC=new A.a(4294944853)
B.lP=new A.a(4294944337)
B.lO=new A.a(4294943565)
B.lN=new A.a(4294943050)
B.lM=new A.a(4294942534)
B.lL=new A.a(4294941762)
B.lK=new A.a(4294941246)
B.lJ=new A.a(4294940731)
B.lI=new A.a(4294939959)
B.bA=new A.a(4294939443)
B.lH=new A.a(4294938925)
B.lG=new A.a(4294938664)
B.lF=new A.a(4294938146)
B.lE=new A.a(4294937628)
B.lD=new A.a(4294937367)
B.lC=new A.a(4294936849)
B.lB=new A.a(4294936331)
B.lA=new A.a(4294936070)
B.ad=new A.a(4294935552)
B.lu=new A.a(4294738432)
B.ls=new A.a(4294541568)
B.li=new A.a(4294344448)
B.l5=new A.a(4294147584)
B.l0=new A.a(4293950465)
B.kU=new A.a(4293753601)
B.kQ=new A.a(4293556481)
B.kL=new A.a(4293359617)
B.by=new A.a(4293162497)
B.kD=new A.a(4292965377)
B.ku=new A.a(4292702721)
B.kq=new A.a(4292505857)
B.kl=new A.a(4292243201)
B.kf=new A.a(4292046081)
B.ka=new A.a(4291783425)
B.k4=new A.a(4291586561)
B.jY=new A.a(4291323905)
B.aH=new A.a(4291126785)
B.jL=new A.a(4290732801)
B.jy=new A.a(4290338817)
B.jo=new A.a(4289944577)
B.jf=new A.a(4289550593)
B.j3=new A.a(4289091072)
B.iU=new A.a(4288697088)
B.iK=new A.a(4288302848)
B.iz=new A.a(4287908864)
B.aA=new A.a(4287514880)
B.ik=new A.a(4287383552)
B.ig=new A.a(4287252224)
B.i7=new A.a(4287120896)
B.i4=new A.a(4286989568)
B.hX=new A.a(4286792704)
B.hS=new A.a(4286661376)
B.hM=new A.a(4286530048)
B.hI=new A.a(4286398720)
B.ax=new A.a(4286267392)
B.bz=new A.a(4294436210)
B.lo=new A.a(4294435951)
B.ln=new A.a(4294435693)
B.lm=new A.a(4294370154)
B.ll=new A.a(4294369896)
B.lk=new A.a(4294369637)
B.lj=new A.a(4294369379)
B.lh=new A.a(4294303840)
B.lg=new A.a(4294303582)
B.aK=new A.a(4294303323)
B.lf=new A.a(4294303057)
B.le=new A.a(4294236999)
B.ld=new A.a(4294236733)
B.l7=new A.a(4294170675)
B.l6=new A.a(4294170408)
B.l4=new A.a(4294104350)
B.l3=new A.a(4294104084)
B.l1=new A.a(4294038026)
B.T=new A.a(4294037760)
B.kY=new A.a(4293906176)
B.kV=new A.a(4293774592)
B.kT=new A.a(4293643265)
B.kO=new A.a(4293511681)
B.kN=new A.a(4293380097)
B.kJ=new A.a(4293248513)
B.kG=new A.a(4293117186)
B.kE=new A.a(4292985602)
B.bx=new A.a(4292854018)
B.kw=new A.a(4292722434)
B.ks=new A.a(4292590850)
B.kp=new A.a(4292393986)
B.km=new A.a(4292262402)
B.kj=new A.a(4292130817)
B.ke=new A.a(4291999233)
B.kc=new A.a(4291802369)
B.k6=new A.a(4291670785)
B.bv=new A.a(4291539201)
B.k_=new A.a(4291407617)
B.jW=new A.a(4291210497)
B.jU=new A.a(4291078657)
B.jO=new A.a(4290881537)
B.jM=new A.a(4290749954)
B.jG=new A.a(4290552834)
B.jC=new A.a(4290420994)
B.jw=new A.a(4290223874)
B.aF=new A.a(4290092290)
B.jm=new A.a(4289829122)
B.jh=new A.a(4289566210)
B.j7=new A.a(4289303042)
B.j0=new A.a(4289039874)
B.iV=new A.a(4288711426)
B.iM=new A.a(4288448258)
B.iH=new A.a(4288185090)
B.iA=new A.a(4287922178)
B.aB=new A.a(4287659010)
B.iq=new A.a(4287461890)
B.ih=new A.a(4287330306)
B.i8=new A.a(4287133186)
B.i2=new A.a(4286936066)
B.hY=new A.a(4286804226)
B.hP=new A.a(4286607106)
B.hJ=new A.a(4286409986)
B.hB=new A.a(4286278402)
B.av=new A.a(4286081282)
B.bu=new A.a(4290242203)
B.jp=new A.a(4289979799)
B.jl=new A.a(4289717139)
B.jd=new A.a(4289520271)
B.j6=new A.a(4289257867)
B.iZ=new A.a(4288995206)
B.iW=new A.a(4288732802)
B.iR=new A.a(4288535934)
B.iJ=new A.a(4288273274)
B.aC=new A.a(4288010870)
B.iw=new A.a(4287748465)
B.io=new A.a(4287420268)
B.ib=new A.a(4287157864)
B.hZ=new A.a(4286829667)
B.hN=new A.a(4286567262)
B.hA=new A.a(4286239065)
B.hu=new A.a(4285976661)
B.hl=new A.a(4285648464)
B.bl=new A.a(4285386059)
B.hb=new A.a(4285123651)
B.h7=new A.a(4284860986)
B.h1=new A.a(4284533042)
B.fX=new A.a(4284270378)
B.fR=new A.a(4284007969)
B.fI=new A.a(4283745305)
B.fE=new A.a(4283417361)
B.fy=new A.a(4283154696)
B.aa=new A.a(4282892288)
B.fo=new A.a(4282826240)
B.fn=new A.a(4282825728)
B.fm=new A.a(4282759936)
B.fl=new A.a(4282693888)
B.fk=new A.a(4282693376)
B.fi=new A.a(4282627328)
B.fg=new A.a(4282561536)
B.ff=new A.a(4282561024)
B.as=new A.a(4282494976)
B.fc=new A.a(4282428672)
B.fb=new A.a(4282362368)
B.f9=new A.a(4282230528)
B.f8=new A.a(4282164224)
B.f7=new A.a(4282097665)
B.f5=new A.a(4282031361)
B.f1=new A.a(4281899521)
B.f0=new A.a(4281833217)
B.bd=new A.a(4281766913)
B.eY=new A.a(4281634817)
B.eW=new A.a(4281568257)
B.eT=new A.a(4281435905)
B.eR=new A.a(4281369345)
B.eQ=new A.a(4281237248)
B.eO=new A.a(4281170688)
B.eM=new A.a(4281038336)
B.eK=new A.a(4280971776)
B.a8=new A.a(4280839680)
B.eH=new A.a(4280773376)
B.eF=new A.a(4280706816)
B.eD=new A.a(4280574976)
B.eC=new A.a(4280508416)
B.eA=new A.a(4280442112)
B.ey=new A.a(4280375552)
B.ev=new A.a(4280243712)
B.eu=new A.a(4280177152)
B.aq=new A.a(4280110848)
B.aG=new A.a(4291097087)
B.jP=new A.a(4290900223)
B.jK=new A.a(4290703359)
B.jH=new A.a(4290572031)
B.jz=new A.a(4290375167)
B.jv=new A.a(4290178559)
B.jq=new A.a(4289981695)
B.jn=new A.a(4289850367)
B.jj=new A.a(4289653503)
B.bt=new A.a(4289456639)
B.j4=new A.a(4289128703)
B.iX=new A.a(4288800511)
B.iO=new A.a(4288472575)
B.iE=new A.a(4288144383)
B.iy=new A.a(4287881983)
B.it=new A.a(4287553791)
B.id=new A.a(4287225855)
B.i1=new A.a(4286897663)
B.ay=new A.a(4286569727)
B.hm=new A.a(4285651455)
B.h5=new A.a(4284733183)
B.fN=new A.a(4283815167)
B.fq=new A.a(4282896895)
B.f3=new A.a(4281978623)
B.eN=new A.a(4281060351)
B.et=new A.a(4280142335)
B.em=new A.a(4279224063)
B.an=new A.a(4278305791)
B.dQ=new A.a(4278305533)
B.dP=new A.a(4278305019)
B.dO=new A.a(4278304761)
B.dN=new A.a(4278304247)
B.ds=new A.a(4278238454)
B.dr=new A.a(4278237940)
B.dq=new A.a(4278237682)
B.dp=new A.a(4278237168)
B.b9=new A.a(4278236910)
B.dn=new A.a(4278236652)
B.dm=new A.a(4278236139)
B.dl=new A.a(4278235881)
B.dk=new A.a(4278235623)
B.dM=new A.a(4278300646)
B.dL=new A.a(4278300388)
B.dK=new A.a(4278300130)
B.dJ=new A.a(4278299617)
B.bb=new A.a(4278299359)
B.dI=new A.a(4278298587)
B.dH=new A.a(4278297814)
B.eb=new A.a(4278362322)
B.ea=new A.a(4278361550)
B.e9=new A.a(4278360777)
B.e8=new A.a(4278360005)
B.eg=new A.a(4278424513)
B.ef=new A.a(4278423740)
B.ap=new A.a(4278422968)
B.ee=new A.a(4278421939)
B.ed=new A.a(4278421167)
B.e7=new A.a(4278354602)
B.e6=new A.a(4278353830)
B.e5=new A.a(4278352801)
B.e4=new A.a(4278352029)
B.dG=new A.a(4278285464)
B.dF=new A.a(4278284692)
B.am=new A.a(4278283663)
B.bq=new A.a(4287736575)
B.is=new A.a(4287539455)
B.ii=new A.a(4287342335)
B.ia=new A.a(4287144959)
B.i3=new A.a(4286947839)
B.hT=new A.a(4286685183)
B.hL=new A.a(4286488063)
B.hD=new A.a(4286290687)
B.hy=new A.a(4286093567)
B.au=new A.a(4285896447)
B.hj=new A.a(4285501695)
B.ha=new A.a(4285041663)
B.h3=new A.a(4284646911)
B.fV=new A.a(4284186879)
B.fM=new A.a(4283792127)
B.fz=new A.a(4283332095)
B.ft=new A.a(4282937343)
B.bf=new A.a(4282214911)
B.be=new A.a(4282082559)
B.eX=new A.a(4281622527)
B.eP=new A.a(4281228287)
B.eG=new A.a(4280768255)
B.ex=new A.a(4280373759)
B.es=new A.a(4279913983)
B.ep=new A.a(4279519487)
B.ek=new A.a(4279059455)
B.eh=new A.a(4278665215)
B.a7=new A.a(4278205183)
B.dj=new A.a(4278204924)
B.di=new A.a(4278204664)
B.dE=new A.a(4278270197)
B.dD=new A.a(4278269938)
B.dC=new A.a(4278269678)
B.dB=new A.a(4278269419)
B.e3=new A.a(4278334952)
B.e2=new A.a(4278334692)
B.bc=new A.a(4278334433)
B.e1=new A.a(4278334174)
B.e0=new A.a(4278334172)
B.e_=new A.a(4278333913)
B.dZ=new A.a(4278333911)
B.dY=new A.a(4278333652)
B.dX=new A.a(4278333650)
B.dW=new A.a(4278333391)
B.dV=new A.a(4278333389)
B.ao=new A.a(4278333130)
B.dU=new A.a(4278332871)
B.dT=new A.a(4278332868)
B.dS=new A.a(4278332609)
B.dR=new A.a(4278332350)
B.dA=new A.a(4278266812)
B.dz=new A.a(4278266553)
B.dy=new A.a(4278266294)
B.dx=new A.a(4278266291)
B.ba=new A.a(4278266032)
B.dw=new A.a(4278265773)
B.dv=new A.a(4278265770)
B.du=new A.a(4278265511)
B.dt=new A.a(4278265252)
B.dh=new A.a(4278199714)
B.dg=new A.a(4278199455)
B.df=new A.a(4278199196)
B.de=new A.a(4278199193)
B.a6=new A.a(4278198934)
B.aJ=new A.a(4292326143)
B.kg=new A.a(4292062719)
B.kb=new A.a(4291799295)
B.k3=new A.a(4291536127)
B.jX=new A.a(4291272703)
B.jQ=new A.a(4290943743)
B.jJ=new A.a(4290680319)
B.jB=new A.a(4290417151)
B.jt=new A.a(4290153727)
B.aD=new A.a(4289890303)
B.jk=new A.a(4289692671)
B.jg=new A.a(4289560575)
B.j9=new A.a(4289363199)
B.j5=new A.a(4289165567)
B.j_=new A.a(4289033471)
B.iY=new A.a(4288835839)
B.iT=new A.a(4288638463)
B.iP=new A.a(4288506367)
B.br=new A.a(4288308735)
B.iG=new A.a(4288176639)
B.iC=new A.a(4287978751)
B.ix=new A.a(4287846655)
B.iu=new A.a(4287714303)
B.ir=new A.a(4287516671)
B.il=new A.a(4287384319)
B.ie=new A.a(4287252223)
B.i6=new A.a(4287054335)
B.az=new A.a(4286922239)
B.i_=new A.a(4286854911)
B.hU=new A.a(4286722047)
B.hR=new A.a(4286654975)
B.hO=new A.a(4286587647)
B.hK=new A.a(4286454783)
B.hH=new A.a(4286387455)
B.hE=new A.a(4286320383)
B.hz=new A.a(4286187519)
B.aw=new A.a(4286120191)
B.hv=new A.a(4285989115)
B.ht=new A.a(4285858039)
B.hr=new A.a(4285792756)
B.hn=new A.a(4285661680)
B.hk=new A.a(4285530604)
B.hh=new A.a(4285399528)
B.he=new A.a(4285334245)
B.bk=new A.a(4285137123)
B.bj=new A.a(4285072093)
B.h8=new A.a(4284941016)
B.h6=new A.a(4284744403)
B.h2=new A.a(4284613326)
B.h_=new A.a(4284416713)
B.fY=new A.a(4284285379)
B.fS=new A.a(4284088766)
B.fP=new A.a(4283957689)
B.fJ=new A.a(4283761076)
B.bi=new A.a(4283629999)
B.fB=new A.a(4283367847)
B.fw=new A.a(4283105694)
B.fp=new A.a(4282843542)
B.fh=new A.a(4282581390)
B.fa=new A.a(4282318981)
B.f6=new A.a(4282056829)
B.f_=new A.a(4281794677)
B.eU=new A.a(4281532524)
B.a9=new A.a(4281270372)
B.U=s([B.k,B.l2,B.ko,B.jD,B.iL,B.hG,B.fZ,B.fd,B.eE,B.bw,B.m3,B.m2,B.lZ,B.lq,B.l9,B.kS,B.kB,B.kd,B.aE,B.lY,B.m_,B.m5,B.k7,B.k0,B.k9,B.kC,B.kR,B.bn,B.kH,B.k2,B.jb,B.ic,B.hg,B.fH,B.f4,B.eB,B.bm,B.m4,B.m0,B.lc,B.kv,B.jT,B.iQ,B.hs,B.fu,B.bh,B.jA,B.hW,B.fA,B.eI,B.eq,B.el,B.ej,B.ec,B.ar,B.la,B.kM,B.ki,B.jx,B.iD,B.hp,B.fD,B.eL,B.m,B.aM,B.lt,B.kZ,B.kF,B.kh,B.jR,B.ja,B.ip,B.hi,B.bB,B.m1,B.lb,B.kz,B.jZ,B.j8,B.hV,B.fU,B.eZ,B.aL,B.bo,B.bs,B.at,B.lz,B.ly,B.lx,B.lw,B.lv,B.ac,B.lr,B.l8,B.kX,B.kP,B.kI,B.kA,B.kr,B.kk,B.aI,B.k1,B.jS,B.jF,B.jr,B.je,B.j2,B.iS,B.iF,B.bp,B.ij,B.i5,B.hQ,B.hF,B.hw,B.ho,B.hd,B.h9,B.ab,B.h0,B.fW,B.fQ,B.fK,B.fF,B.fC,B.fx,B.fr,B.bg,B.aN,B.lX,B.lW,B.lV,B.lU,B.lT,B.lS,B.lR,B.lQ,B.bC,B.lP,B.lO,B.lN,B.lM,B.lL,B.lK,B.lJ,B.lI,B.bA,B.lH,B.lG,B.lF,B.lE,B.lD,B.lC,B.lB,B.lA,B.ad,B.lu,B.ls,B.li,B.l5,B.l0,B.kU,B.kQ,B.kL,B.by,B.kD,B.ku,B.kq,B.kl,B.kf,B.ka,B.k4,B.jY,B.aH,B.jL,B.jy,B.jo,B.jf,B.j3,B.iU,B.iK,B.iz,B.aA,B.ik,B.ig,B.i7,B.i4,B.hX,B.hS,B.hM,B.hI,B.ax,B.bz,B.lo,B.ln,B.lm,B.ll,B.lk,B.lj,B.lh,B.lg,B.aK,B.lf,B.le,B.ld,B.l7,B.l6,B.l4,B.l3,B.l1,B.T,B.kY,B.kV,B.kT,B.kO,B.kN,B.kJ,B.kG,B.kE,B.bx,B.kw,B.ks,B.kp,B.km,B.kj,B.ke,B.kc,B.k6,B.bv,B.k_,B.jW,B.jU,B.jO,B.jM,B.jG,B.jC,B.jw,B.aF,B.jm,B.jh,B.j7,B.j0,B.iV,B.iM,B.iH,B.iA,B.aB,B.iq,B.ih,B.i8,B.i2,B.hY,B.hP,B.hJ,B.hB,B.av,B.bu,B.jp,B.jl,B.jd,B.j6,B.iZ,B.iW,B.iR,B.iJ,B.aC,B.iw,B.io,B.ib,B.hZ,B.hN,B.hA,B.hu,B.hl,B.bl,B.hb,B.h7,B.h1,B.fX,B.fR,B.fI,B.fE,B.fy,B.aa,B.fo,B.fn,B.fm,B.fl,B.fk,B.fi,B.fg,B.ff,B.as,B.fc,B.fb,B.f9,B.f8,B.f7,B.f5,B.f1,B.f0,B.bd,B.eY,B.eW,B.eT,B.eR,B.eQ,B.eO,B.eM,B.eK,B.a8,B.eH,B.eF,B.eD,B.eC,B.eA,B.ey,B.ev,B.eu,B.aq,B.aG,B.jP,B.jK,B.jH,B.jz,B.jv,B.jq,B.jn,B.jj,B.bt,B.j4,B.iX,B.iO,B.iE,B.iy,B.it,B.id,B.i1,B.ay,B.hm,B.h5,B.fN,B.fq,B.f3,B.eN,B.et,B.em,B.an,B.dQ,B.dP,B.dO,B.dN,B.ds,B.dr,B.dq,B.dp,B.b9,B.dn,B.dm,B.dl,B.dk,B.dM,B.dL,B.dK,B.dJ,B.bb,B.dI,B.dH,B.eb,B.ea,B.e9,B.e8,B.eg,B.ef,B.ap,B.ee,B.ed,B.e7,B.e6,B.e5,B.e4,B.dG,B.dF,B.am,B.bq,B.is,B.ii,B.ia,B.i3,B.hT,B.hL,B.hD,B.hy,B.au,B.hj,B.ha,B.h3,B.fV,B.fM,B.fz,B.ft,B.bf,B.be,B.eX,B.eP,B.eG,B.ex,B.es,B.ep,B.ek,B.eh,B.a7,B.dj,B.di,B.dE,B.dD,B.dC,B.dB,B.e3,B.e2,B.bc,B.e1,B.e0,B.e_,B.dZ,B.dY,B.dX,B.dW,B.dV,B.ao,B.dU,B.dT,B.dS,B.dR,B.dA,B.dz,B.dy,B.dx,B.ba,B.dw,B.dv,B.du,B.dt,B.dh,B.dg,B.df,B.de,B.a6,B.aJ,B.kg,B.kb,B.k3,B.jX,B.jQ,B.jJ,B.jB,B.jt,B.aD,B.jk,B.jg,B.j9,B.j5,B.j_,B.iY,B.iT,B.iP,B.br,B.iG,B.iC,B.ix,B.iu,B.ir,B.il,B.ie,B.i6,B.az,B.i_,B.hU,B.hR,B.hO,B.hK,B.hH,B.hE,B.hz,B.aw,B.hv,B.ht,B.hr,B.hn,B.hk,B.hh,B.he,B.bk,B.bj,B.h8,B.h6,B.h2,B.h_,B.fY,B.fS,B.fP,B.fJ,B.bi,B.fB,B.fw,B.fp,B.fh,B.fa,B.f6,B.f_,B.eU,B.a9],t.O)
B.C=new A.a5(0,"rawGlobal")
B.o=new A.a5(1,"rawLocal")
B.u=new A.a5(2,"compactRle")
B.x=new A.a5(14,"varUintRle")
B.z=new A.a5(6,"lzPixels")
B.h=new A.a5(7,"quadtree")
B.A=new A.a5(8,"bitplanes")
B.B=new A.a5(9,"adaptiveBitplanes")
B.D=new A.a5(11,"compactRowDelta")
B.t=new A.a5(13,"rowDelta")
B.w=new A.a5(5,"rowRepeat")
B.v=new A.a5(3,"compactSparse")
B.y=new A.a5(15,"varUintSparse")
B.p=new A.a5(4,"biColorMask")
B.qz=s([B.C,B.o,B.u,B.x,B.z,B.h,B.A,B.B,B.D,B.t,B.w,B.v,B.y,B.p],t.H)
B.yb=new A.bC(1,1,0)
B.yc=new A.bC(1,1,1)
B.yd=new A.bC(1,1,2)
B.yf=new A.bC(-1,1,0)
B.ye=new A.bC(1,-1,0)
B.yg=new A.bC(-1,-1,0)
B.qA=s([B.yb,B.yc,B.yd,B.yf,B.ye,B.yg],A.a2("o<bC>"))
B.qB=s([B.k,B.bw,B.aE,B.bn,B.bm,B.bh,B.ar,B.m,B.aM,B.bB,B.aL,B.ac,B.aI,B.bp,B.ab,B.bg,B.aN,B.bC,B.bA,B.ad,B.by,B.aH,B.aA,B.ax,B.bz,B.aK,B.T,B.bx,B.bv,B.aF,B.aB,B.av,B.bu,B.aC,B.bl,B.aa,B.as,B.bd,B.a8,B.aq,B.aG,B.bt,B.ay,B.an,B.b9,B.bb,B.ap,B.am,B.bq,B.au,B.be,B.a7,B.bc,B.ao,B.ba,B.a6,B.aJ,B.aD,B.br,B.az,B.aw,B.bj,B.bi,B.a9],t.O)
B.qK=s([98,115,116,99],t.t)
B.qL=s([98,99,115,105],t.t)
B.qH=s([97,115,100,99],t.t)
B.mm=s([101,105,111,116],t.t)
B.qJ=s([97,32,101,105],t.t)
B.bG=s([101,105,97,111],t.t)
B.mq=s([101,111,115,114],t.t)
B.nZ=s([111,110,116,97],t.t)
B.po=s([32,111,97,110],t.t)
B.mB=s([101,97,105,111],t.t)
B.nX=s([111,105,104,101],t.t)
B.mE=s([101,97,116,105],t.t)
B.mM=s([105,103,114,97],t.t)
B.aO=s([101,97,111,105],t.t)
B.pp=s([32,114,110,115],t.t)
B.pi=s([32,110,114,112],t.t)
B.ph=s([32,110,108,114],t.t)
B.o_=s([111,32,97,116],t.t)
B.qE=s([97,105,111,101],t.t)
B.od=s([117,101,105,97],t.t)
B.bN=s([111,101,105,97],t.t)
B.mP=s([105,97,122,111],t.t)
B.qD=s([97,105,101,111],t.t)
B.oh=s([117,116,32,114],t.t)
B.E=s([32,111,97,105],t.t)
B.pG=s([32,48,50,97],t.t)
B.ql=s([32,98,51,104],t.t)
B.pQ=s([32,48,56,57],t.t)
B.qe=s([32,57,53,104],t.t)
B.mQ=s([105,97,32,101],t.t)
B.oA=s([32,105,114,117],t.t)
B.qu=s([51,32,102,53],t.t)
B.pU=s([32,49,56,53],t.t)
B.q7=s([32,54,98,102],t.t)
B.pC=s([32,48,49,54],t.t)
B.ob=s([116,32,103,115],t.t)
B.qj=s([32,97,110,111],t.t)
B.pn=s([32,111,49,50],t.t)
B.ot=s([32,101,111,97],t.t)
B.pF=s([32,48,50,54],t.t)
B.nK=s([110,111,32,97],t.t)
B.qm=s([32,99,117,100],t.t)
B.qM=s([B.qH,B.mm,B.qJ,B.bG,B.mq,B.nZ,B.po,B.mB,B.nX,B.mE,B.mM,B.aO,B.pp,B.pi,B.ph,B.o_,B.qE,B.od,B.bN,B.mP,B.qD,B.oh,B.E,B.pG,B.ql,B.pQ,B.qe,B.mQ,B.oA,B.qu,B.pU,B.q7,B.pC,B.ob,B.E,B.qj,B.pn,B.ot,B.pF,B.E,B.nK,B.E,B.qm,B.E,B.E,B.E],t.q)
B.qN=s([32,1082,1089,1088,1110,1084,1091,1085,1079,1073,1083,1076,1086,1080,1103,1072,1077,1090,1074,1096,1095,1081,1075,1087,1078,1102,1094,1093,1108,1097,1092,1111],t.t)
B.qO=s([B.k,B.m],t.O)
B.ng=s([1085,1087,1089,1074],t.t)
B.nD=s([1090,1077,32,1086],t.t)
B.oL=s([32,1077,1086,1072],t.t)
B.p_=s([32,1090,1076,1078],t.t)
B.bK=s([1086,1072,1077,1080],t.t)
B.nl=s([1086,1072,32,1080],t.t)
B.bR=s([32,1090,1085,1088],t.t)
B.ne=s([1080,1100,1086,1077],t.t)
B.bJ=s([1072,1086,1077,1080],t.t)
B.p9=s([32,1090,1085,1083],t.t)
B.p1=s([32,1090,1079,1083],t.t)
B.bM=s([1086,1072,32,1100],t.t)
B.nr=s([1086,1088,1099,1077],t.t)
B.oK=s([32,1077,1072,1086],t.t)
B.nm=s([1086,1076,1072,1080],t.t)
B.n5=s([1077,1090,1072,1080],t.t)
B.oP=s([32,1083,1082,1090],t.t)
B.mV=s([1072,32,1085,1080],t.t)
B.oZ=s([32,1090,1076,1074],t.t)
B.oN=s([32,1081,1096,1083],t.t)
B.nq=s([1086,1088,1080,1072],t.t)
B.pa=s([32,1090,1095,1082],t.t)
B.nv=s([1086,32,1072,1091],t.t)
B.n1=s([1077,1085,1076,1080],t.t)
B.n0=s([1077,1080,1072,1082],t.t)
B.pb=s([32,1090,1095,1089],t.t)
B.bP=s([32,1085,1082,1089],t.t)
B.nE=s([1090,1082,1085,1083],t.t)
B.n_=s([1077,1072,1105,1080],t.t)
B.nb=s([1080,1077,1072,32],t.t)
B.nd=s([1080,1086,1083,1077],t.t)
B.pB=s([32,48,49,52],t.t)
B.pK=s([32,48,53,50],t.t)
B.pH=s([32,48,51,50],t.t)
B.p5=s([32,1090,1084,1083],t.t)
B.pI=s([32,48,51,53],t.t)
B.pL=s([32,48,53,54],t.t)
B.q5=s([32,54,48,50],t.t)
B.q8=s([32,55,48,53],t.t)
B.bW=s([32,53,56,48],t.t)
B.qc=s([32,57,48,53],t.t)
B.py=s([32,48,1084,1082],t.t)
B.n8=s([1077,1103,1105,1080],t.t)
B.qP=s([B.ng,B.nD,B.oL,B.p_,B.bK,B.nl,B.bR,B.ne,B.bJ,B.p9,B.p1,B.bM,B.nr,B.bJ,B.oK,B.nm,B.n5,B.oP,B.mV,B.oZ,B.oN,B.nq,B.pa,B.nv,B.n1,B.n0,B.pb,B.bP,B.nE,B.n_,B.nb,B.nd,B.pB,B.pK,B.pH,B.p5,B.pI,B.pL,B.q5,B.q8,B.bW,B.qc,B.py,B.n8],t.q)
B.qQ=s([0,9,18,27,36,45,54,63,64,73,82,91,100,109,118,127,128,137,146,155,164,173,182,191,192,201,210,219,228,237,246,255,256,265,274,283,292,301,310,319,320,329,338,347,356,365,374,383,384,393,402,411,420,429,438,447,448,457,466,475,484,493,502,511,1,2,3,4,5,6,7,8,10,11,12,13,14,15,16,17,19,20,21,22,23,24,25,26,28,29,30,31,32,33,34,35,37,38,39,40,41,42,43,44,46,47,48,49,50,51,52,53,55,56,57,58,59,60,61,62,65,66,67,68,69,70,71,72],t.t)
B.qR=s([B.k,B.bo,B.m,B.ac,B.T,B.aa,B.bf,B.aw],t.O)
B.aX=new A.a5(10,"directBitplanes")
B.aY=new A.a5(12,"directRowDelta")
B.qS=s([B.C,B.o,B.u,B.x,B.z,B.h,B.aX,B.aY,B.w],t.H)
B.qT=s([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,123,124,125,126,127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146,147,148,149,150,151,152,153,154,155,156,157,158,159,160,161,162,163,164,165,166,167,168,169,170,171,172,173,174,175,176,177,178,179,180,181,182,183,184,185,186,187,188,189,190,191,192,193,194,195,196,197,198,199,200,201,202,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,230,231,232,233,234,235,236,237,238,239,240,241,242,243,244,245,246,247,248,249,250,251,252,253,254,255,256,257,258,259,260,261,262,263,264,265,266,267,268,269,270,271,272,273,274,275,276,277,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,301,302,303,304,305,306,307,308,309,310,311,312,313,314,315,316,317,318,319,320,321,322,323,324,325,326,327,328,329,330,331,332,333,334,335,336,337,338,339,340,341,342,343,344,345,346,347,348,349,350,351,352,353,354,355,356,357,358,359,360,361,362,363,364,365,366,367,368,369,370,371,372,373,374,375,376,377,378,379,380,381,382,383,384,385,386,387,388,389,390,391,392,393,394,395,396,397,398,399,400,401,402,403,404,405,406,407,408,409,410,411,412,413,414,415,416,417,418,419,420,421,422,423,424,425,426,427,428,429,430,431,432,433,434,435,436,437,438,439,440,441,442,443,444,445,446,447,448,449,450,451,452,453,454,455,456,457,458,459,460,461,462,463,464,465,466,467,468,469,470,471,472,473,474,475,476,477,478,479,480,481,482,483,484,485,486,487,488,489,490,491,492,493,494,495,496,497,498,499,500,501,502,503,504,505,506,507,508,509,510,511],t.t)
B.oc=s([116,97,105,115],t.t)
B.nN=s([110,114,32,117],t.t)
B.pk=s([32,111,101,97],t.t)
B.nO=s([110,116,108,32],t.t)
B.nQ=s([110,116,115,32],t.t)
B.nB=s([108,111,32,101],t.t)
B.my=s([101,32,110,111],t.t)
B.ms=s([101,111,32,97],t.t)
B.pj=s([32,111,101,115],t.t)
B.oy=s([32,104,111,101],t.t)
B.nW=s([111,104,97,101],t.t)
B.mu=s([101,115,32,111],t.t)
B.bH=s([101,105,97,32],t.t)
B.ps=s([32,116,101,104],t.t)
B.pm=s([32,111,114,105],t.t)
B.pl=s([32,111,104,101],t.t)
B.mv=s([101,117,111,97],t.t)
B.mI=s([103,32,105,101],t.t)
B.pq=s([32,114,115,110],t.t)
B.mz=s([101,32,115,105],t.t)
B.o7=s([116,115,32,114],t.t)
B.mo=s([101,105,52,97],t.t)
B.pw=s([32,116,112,105],t.t)
B.qq=s([48,32,53,50],t.t)
B.og=s([117,111,97,101],t.t)
B.pM=s([32,48,54,100],t.t)
B.pX=s([32,50,53,48],t.t)
B.pf=s([32,109,54,48],t.t)
B.pJ=s([32,48,52,54],t.t)
B.mx=s([101,122,121,105],t.t)
B.pO=s([32,48,54,50],t.t)
B.oi=s([117,32,109,116],t.t)
B.pS=s([32,48,57,56],t.t)
B.oY=s([32,108,99,114],t.t)
B.q3=s([32,54,100,57],t.t)
B.pz=s([32,48,109,57],t.t)
B.qU=s([B.oc,B.nN,B.pk,B.nO,B.nQ,B.nB,B.my,B.ms,B.pj,B.oy,B.nW,B.mu,B.bH,B.ps,B.pm,B.pl,B.aO,B.mv,B.mI,B.pq,B.mz,B.o7,B.mo,B.pw,B.qq,B.og,B.pM,B.pX,B.pf,B.pJ,B.mx,B.pO,B.oi,B.pS,B.oY,B.q3,B.pz],t.q)
B.qV=s([0,84,63,100,118,155,191,210,246,292,310,338,411,447,492,511],t.t)
B.rm=s([-1,-1],t.t)
B.mk=s([0,-1],t.t)
B.on=s([1,-1],t.t)
B.rk=s([-1,0],t.t)
B.ol=s([1,0],t.t)
B.rl=s([-1,1],t.t)
B.mi=s([0,1],t.t)
B.om=s([1,1],t.t)
B.qW=s([B.rm,B.mk,B.on,B.rk,B.ol,B.rl,B.mi,B.om],t.q)
B.kW=new A.a(4293848814)
B.kx=new A.a(4292730333)
B.k5=new A.a(4291611852)
B.jE=new A.a(4290493371)
B.jc=new A.a(4289374890)
B.iI=new A.a(4288256409)
B.i9=new A.a(4287137928)
B.hx=new A.a(4286019447)
B.fL=new A.a(4283782485)
B.fj=new A.a(4282664004)
B.eV=new A.a(4281545523)
B.ez=new A.a(4280427042)
B.eo=new A.a(4279308561)
B.qX=s([B.k,B.kW,B.kx,B.k5,B.jE,B.jc,B.iI,B.i9,B.hx,B.at,B.fL,B.fj,B.eV,B.ez,B.eo,B.m],t.O)
B.nx=s([1087,1074,1085,1090],t.t)
B.nh=s([1086,1072,1080,1091],t.t)
B.nG=s([1090,1100,1103,1087],t.t)
B.oJ=s([32,1076,1085,1083],t.t)
B.nk=s([1086,1072,32,1077],t.t)
B.oF=s([32,1074,1090,1083],t.t)
B.mT=s([1072,1086,1077,1110],t.t)
B.mX=s([1072,32,1085,1110],t.t)
B.nI=s([1091,1072,1086,1110],t.t)
B.n7=s([1077,1100,1080,1103],t.t)
B.bL=s([1086,1072,1077,1091],t.t)
B.oR=s([32,1084,1074,1076],t.t)
B.oG=s([32,1074,1090,1089],t.t)
B.oO=s([32,1082,1090,1074],t.t)
B.oT=s([32,1085,1090,1083],t.t)
B.oS=s([32,1085,1088,1084],t.t)
B.mR=s([1072,1080,1086,1100],t.t)
B.oE=s([32,1072,1080,1110],t.t)
B.nc=s([1080,1086,1077,1091],t.t)
B.na=s([1080,1072,1077,1086],t.t)
B.oU=s([32,1085,1090,1086],t.t)
B.nj=s([1086,1072,1110,1088],t.t)
B.nz=s([1088,1086,1110,1077],t.t)
B.n3=s([1077,1085,32,1080],t.t)
B.pg=s([32,1108,1090,1074],t.t)
B.n9=s([1077,1110,1102,1103],t.t)
B.oX=s([32,1086,1080,1090],t.t)
B.p4=s([32,1090,1084,1076],t.t)
B.nn=s([1086,1077,1072,1091],t.t)
B.nT=s([1110,1086,1072,1090],t.t)
B.pe=s([32,1093,1111,1085],t.t)
B.pY=s([32,50,54,48],t.t)
B.pW=s([32,50,51,48],t.t)
B.qt=s([50,48,32,53],t.t)
B.q1=s([32,51,55,48],t.t)
B.oH=s([32,1074,48,50],t.t)
B.qr=s([48,32,54,50],t.t)
B.qy=s([56,32,50,51],t.t)
B.bT=s([32,48,1082,1084],t.t)
B.qx=s([54,32,57,1075],t.t)
B.oW=s([32,1086,1072,1085],t.t)
B.qY=s([B.nx,B.nh,B.nG,B.bK,B.oJ,B.nk,B.oF,B.mT,B.mX,B.nI,B.n7,B.bL,B.oR,B.oG,B.oO,B.oT,B.oS,B.mR,B.oE,B.nc,B.na,B.oU,B.nj,B.nz,B.n3,B.pg,B.n9,B.oX,B.p4,B.nn,B.nT,B.pe,B.pY,B.pW,B.bP,B.qt,B.q1,B.oH,B.qr,B.qy,B.bT,B.bT,B.qx,B.oW],t.q)
B.d=new A.bP(0,"h")
B.b1=new A.bP(1,"v")
B.b2=new A.bP(2,"s")
B.b3=new A.bP(3,"sv")
B.F=s([B.d,B.b1,B.b2,B.b3],t.ff)
B.qZ=s([57,52,54,55,56,223,120,48,113],t.t)
B.r_=s([32,116,108,109,112,117,105,114,99,115,103,118,101,111,97,110,100,98,104,122,102,113,232,49,51,50,52,119,107,55,54,56],t.t)
B.bX=s([B.d,B.b1,B.b2],t.ff)
B.O=new A.bL(0,"vector")
B.P=new A.bL(1,"mixed")
B.vY=new A.bL(2,"raster")
B.vZ=new A.bL(3,"reserved")
B.bY=s([B.O,B.P,B.vY,B.vZ],A.a2("o<bL>"))
B.bZ=s([B.o,B.u,B.x,B.z,B.h,B.A,B.B,B.D,B.t,B.w,B.v,B.y,B.p],t.H)
B.r0=s([B.C,B.o,B.u,B.x,B.z,B.h,B.w],t.H)
B.r1=s([B.k,B.aE,B.at,B.m,B.aM,B.aL,B.ac,B.ab,B.aN,B.ad,B.aH,B.aA,B.aK,B.T,B.aF,B.av,B.aC,B.aa,B.a8,B.aq,B.aG,B.an,B.ap,B.am,B.au,B.a7,B.ao,B.a6,B.aJ,B.aD,B.az,B.a9],t.O)
B.xC=new A.B(97,768,224)
B.xD=new A.B(97,770,226)
B.xn=new A.B(65,768,192)
B.xo=new A.B(65,770,194)
B.xE=new A.B(99,807,231)
B.xp=new A.B(67,807,199)
B.x3=new A.B(101,768,232)
B.x4=new A.B(101,769,233)
B.x5=new A.B(101,770,234)
B.x6=new A.B(101,776,235)
B.xq=new A.B(69,768,200)
B.xr=new A.B(69,769,201)
B.xs=new A.B(69,770,202)
B.xt=new A.B(69,776,203)
B.xb=new A.B(105,768,236)
B.xc=new A.B(105,770,238)
B.xd=new A.B(105,776,239)
B.xu=new A.B(73,768,204)
B.xv=new A.B(73,770,206)
B.xw=new A.B(73,776,207)
B.xi=new A.B(111,770,244)
B.xj=new A.B(111,776,246)
B.xx=new A.B(79,770,212)
B.xy=new A.B(79,776,214)
B.xk=new A.B(117,768,249)
B.xl=new A.B(117,770,251)
B.xm=new A.B(117,776,252)
B.xz=new A.B(85,768,217)
B.xA=new A.B(85,770,219)
B.xB=new A.B(85,776,220)
B.xe=new A.B(1077,776,1105)
B.x8=new A.B(1045,776,1025)
B.xf=new A.B(1080,774,1081)
B.x9=new A.B(1048,774,1049)
B.xh=new A.B(1110,776,1111)
B.x7=new A.B(1030,776,1031)
B.xg=new A.B(1091,774,1118)
B.xa=new A.B(1059,774,1038)
B.r2=s([B.xC,B.xD,B.xn,B.xo,B.xE,B.xp,B.x3,B.x4,B.x5,B.x6,B.xq,B.xr,B.xs,B.xt,B.xb,B.xc,B.xd,B.xu,B.xv,B.xw,B.xi,B.xj,B.xx,B.xy,B.xk,B.xl,B.xm,B.xz,B.xA,B.xB,B.xe,B.x8,B.xf,B.x9,B.xh,B.x7,B.xg,B.xa],A.a2("o<+(e,e,e)>"))
B.r3=s([32,1082,1083,1084,1089,1077,1088,1074,1085,1103,1076,1091,1090,1095,1086,1087,1079,1099,1081,1075,1073,1078,1072,1096,1102,1093,1100,1101,50,1092,1094,49],t.t)
B.x2=new A.bA(3,0)
B.x_=new A.bA(19,4)
B.x1=new A.bA(275,20)
B.wZ=new A.bA(16383,276)
B.x0=new A.bA(2097151,16384)
B.r4=s([B.x2,B.x_,B.x1,B.wZ,B.x0],A.a2("o<+max,min(e,e)>"))
B.r5=s([50,51,1100,49,52,53,56,54,55,48,57,1169],t.t)
B.wT=new A.a0(0,"mono")
B.wU=new A.a0(1,"master4")
B.wV=new A.a0(2,"master8")
B.wW=new A.a0(3,"master16")
B.wX=new A.a0(4,"master32")
B.wY=new A.a0(5,"master64")
B.a3=new A.a0(6,"grayscale16")
B.a4=new A.a0(7,"grayscale32")
B.a5=new A.a0(8,"grayscale8")
B.cR=new A.a0(9,"dynamicGlobal8")
B.cM=new A.a0(10,"dynamicGlobal16")
B.cN=new A.a0(11,"dynamicGlobal32")
B.cO=new A.a0(12,"dynamicGlobal64")
B.cP=new A.a0(13,"dynamicGlobal128")
B.cQ=new A.a0(14,"dynamicGlobal256")
B.l=new A.a0(15,"dynamicGlobal512")
B.ae=s([B.wT,B.wU,B.wV,B.wW,B.wX,B.wY,B.a3,B.a4,B.a5,B.cR,B.cM,B.cN,B.cO,B.cP,B.cQ,B.l],A.a2("o<a0>"))
B.r6=s([B.o,B.u,B.x,B.v,B.y,B.z,B.h,B.A,B.B,B.D,B.t,B.w,B.p],t.H)
B.r7=s([],t.I)
B.rb=s([],t.q)
B.c_=s([],t.M)
B.V=s([],t.d)
B.W=s([],t._)
B.rc=s([],t.r)
B.c2=s([],t.m)
B.c1=s([],t.dy)
B.aP=s([],t.gS)
B.ra=s([],t.do)
B.rd=s([],t.g6)
B.c0=s([],t.p)
B.n=s([],t.t)
B.re=s([0,18,85,63,64,82,91,118,128,155,173,182,201,210,237,255,265,283,310,319,320,347,374,383,393,411,429,447,448,457,475,511],t.t)
B.rf=s([32,115,116,98,104,111,103,108,105,109,110,114,117,119,107,102,101,99,97,100,122,112,252,118,106,246,228,49,51,50,121,53],t.t)
B.nf=s([1085,1087,1074,1089],t.t)
B.mU=s([1072,1086,32,1083],t.t)
B.nt=s([1086,1100,32,1072],t.t)
B.nw=s([1086,32,1077,1072],t.t)
B.nH=s([1090,32,1077,1086],t.t)
B.oD=s([32,1072,1077,1086],t.t)
B.mS=s([1072,1086,1077,1091],t.t)
B.p2=s([32,1090,1079,1085],t.t)
B.n4=s([1077,1086,1072,1091],t.t)
B.p0=s([32,1090,1078,1089],t.t)
B.mZ=s([1077,1072,1090,1085],t.t)
B.oI=s([32,1076,1073,1090],t.t)
B.no=s([1086,1088,1072,1077],t.t)
B.mW=s([1072,32,1085,1086],t.t)
B.oM=s([32,1081,1083,1090],t.t)
B.p3=s([32,1090,1082,1089],t.t)
B.np=s([1086,1088,1076,1072],t.t)
B.ns=s([1086,1099,1091,1088],t.t)
B.n2=s([1077,1085,1091,1072],t.t)
B.oQ=s([32,1083,1089,1090],t.t)
B.n6=s([1077,1100,1072,1090],t.t)
B.nJ=s([1095,32,1090,1076],t.t)
B.nu=s([1086,32,1072,1079],t.t)
B.oV=s([32,1085,1096,1090],t.t)
B.nF=s([1090,1082,1092,1074],t.t)
B.pV=s([32,50,48,52],t.t)
B.ni=s([1086,1072,1092,1091],t.t)
B.mY=s([1077,1072,1074,1099],t.t)
B.qs=s([48,53,32,49],t.t)
B.p6=s([32,1090,1084,1086],t.t)
B.pE=s([32,48,50,52],t.t)
B.qb=s([32,56,55,57],t.t)
B.qw=s([54,32,53,1086],t.t)
B.pN=s([32,48,54,1089],t.t)
B.q6=s([32,54,50,53],t.t)
B.qp=s([48,32,50,53],t.t)
B.qo=s([48,32,1084,51],t.t)
B.bQ=s([32,1086,1077,1072],t.t)
B.rg=s([B.nf,B.mU,B.nt,B.nw,B.nH,B.bR,B.bL,B.oD,B.mS,B.p2,B.n4,B.p0,B.bM,B.mZ,B.oI,B.no,B.mW,B.oM,B.p3,B.np,B.ns,B.n2,B.oQ,B.n6,B.nJ,B.nu,B.oV,B.nF,B.pV,B.ni,B.mY,B.qs,B.bW,B.p6,B.pE,B.qb,B.qw,B.pN,B.q6,B.qp,B.qo,B.bQ,B.bQ],t.q)
B.jN=new A.a(4290822336)
B.fO=new A.a(4283848278)
B.rh=s([B.k,B.jN,B.fO,B.m],t.O)
B.ri=s([113,54,55,57,48],t.t)
B.c3=s([B.C,B.o,B.u,B.x,B.z,B.h,B.A,B.B,B.aX,B.D,B.aY,B.t,B.w,B.v,B.y,B.p],t.H)
B.c4=s([32,46,44,33,63,58,59,45,8212,95,39,34,171,187,8220,8221,8222,8216,8217,40,41,91,93,47,92,64,35,37,38,43,61,10],t.t)
B.cV=new A.am([!1,!1,!1,!1])
B.cY=new A.am([!1,!0,!1,!1])
B.cW=new A.am([!1,!1,!1,!0])
B.cX=new A.am([!1,!0,!1,!0])
B.cU=new A.am([!0,!1,!1,!1])
B.d_=new A.am([!0,!0,!1,!1])
B.cZ=new A.am([!0,!1,!1,!0])
B.cT=new A.am([!0,!0,!1,!0])
B.xG=new A.am([!0,!1,!0,!1])
B.xI=new A.am([!0,!0,!0,!1])
B.xF=new A.am([!0,!1,!0,!0])
B.xH=new A.am([!0,!0,!0,!0])
B.c5=s([B.cV,B.cY,B.cW,B.cX,B.cU,B.d_,B.cZ,B.cT,B.xG,B.xI,B.xF,B.xH],t.dl)
B.lp=new A.a(4294440951)
B.l_=new A.a(4293914607)
B.kK=new A.a(4293322470)
B.ky=new A.a(4292796126)
B.kn=new A.a(4292269782)
B.k8=new A.a(4291743438)
B.jV=new A.a(4291151301)
B.jI=new A.a(4290624957)
B.js=new A.a(4290098613)
B.ji=new A.a(4289572269)
B.j1=new A.a(4289045925)
B.iN=new A.a(4288453788)
B.iB=new A.a(4287927444)
B.im=new A.a(4287401100)
B.i0=new A.a(4286874756)
B.hC=new A.a(4286282619)
B.hq=new A.a(4285756275)
B.hc=new A.a(4285229931)
B.h4=new A.a(4284703587)
B.fT=new A.a(4284111450)
B.fG=new A.a(4283585106)
B.fv=new A.a(4283058762)
B.fe=new A.a(4282532418)
B.f2=new A.a(4281940281)
B.eS=new A.a(4281413937)
B.eJ=new A.a(4280887593)
B.ew=new A.a(4280361249)
B.er=new A.a(4279769112)
B.en=new A.a(4279242768)
B.ei=new A.a(4278716424)
B.rj=s([B.k,B.lp,B.l_,B.kK,B.ky,B.kn,B.k8,B.jV,B.jI,B.js,B.ji,B.j1,B.iN,B.iB,B.im,B.i0,B.hC,B.hq,B.hc,B.h4,B.fT,B.fG,B.fv,B.fe,B.f2,B.eS,B.eJ,B.ew,B.er,B.en,B.ei,B.m],t.O)
B.Y=new A.aV(0,"block")
B.L=new A.aV(1,"compactBlock")
B.ah=new A.aV(2,"boundsBlock")
B.Z=new A.aV(3,"compactBoundsBlock")
B.M=new A.aV(4,"regions")
B.N=new A.aV(5,"compactRegionsStream")
B.a_=new A.aV(6,"solidBackground")
B.a0=new A.aV(7,"solidRects")
B.c6=s([B.Y,B.L,B.ah,B.Z,B.M,B.N,B.a_,B.a0],A.a2("o<aV>"))
B.af=s([B.C,B.o,B.u,B.v,B.p,B.w,B.z,B.h,B.A,B.B,B.aX,B.D,B.aY,B.t,B.x,B.y],t.H)
B.rn=s([0,9,18,27,36,45,54,63,64,73,82,91,100,109,118,127,128,137,146,155,164,173,182,191,192,201,210,219,228,237,246,255,256,265,274,283,292,301,310,319,320,329,338,347,356,365,374,383,384,393,402,411,420,429,438,447,448,457,466,475,484,493,502,511,1,2,3,4,5,6,7,8,10,11,12,13,14,15,16,17,19,20,21,22,23,24,25,26,28,29,30,31,32,33,34,35,37,38,39,40,41,42,43,44,46,47,48,49,50,51,52,53,55,56,57,58,59,60,61,62,65,66,67,68,69,70,71,72,74,75,76,77,78,79,80,81,83,84,85,86,87,88,89,90,92,93,94,95,96,97,98,99,101,102,103,104,105,106,107,108,110,111,112,113,114,115,116,117,119,120,121,122,123,124,125,126,129,130,131,132,133,134,135,136,138,139,140,141,142,143,144,145,147,148,149,150,151,152,153,154,156,157,158,159,160,161,162,163,165,166,167,168,169,170,171,172,174,175,176,177,178,179,180,181,183,184,185,186,187,188,189,190,193,194,195,196,197,198,199,200,202,203,204,205,206,207,208,209,211,212,213,214,215,216,217,218],t.t)
B.ml=s([100,112,108,115],t.t)
B.o1=s([114,32,116,105],t.t)
B.or=s([32,101,105,111],t.t)
B.nV=s([111,104,101,97],t.t)
B.ow=s([32,101,97,111],t.t)
B.mC=s([101,97,108,32],t.t)
B.nR=s([110,117,105,114],t.t)
B.bS=s([32,115,110,114],t.t)
B.mO=s([105,32,110,115],t.t)
B.pu=s([32,116,101,97],t.t)
B.pt=s([32,116,101,115],t.t)
B.mp=s([101,111,105,97],t.t)
B.qF=s([97,111,101,114],t.t)
B.oa=s([116,32,101,112],t.t)
B.mr=s([101,111,117,97],t.t)
B.nY=s([111,105,108,101],t.t)
B.mn=s([101,105,32,117],t.t)
B.mt=s([101,114,97,110],t.t)
B.bI=s([101,111,97,32],t.t)
B.qG=s([97,114,105,111],t.t)
B.oj=s([117,32,113,114],t.t)
B.os=s([32,101,111,116],t.t)
B.qI=s([97,117,111,32],t.t)
B.J=s([32,101,115,97],t.t)
B.ov=s([32,101,97,105],t.t)
B.pD=s([32,48,49,57],t.t)
B.ou=s([32,101,116,111],t.t)
B.q_=s([32,51,49,55],t.t)
B.pR=s([32,48,57,50],t.t)
B.qf=s([32,97,101,105],t.t)
B.qd=s([32,57,52,51],t.t)
B.mL=s([105,101,97,111],t.t)
B.q0=s([32,51,52,56],t.t)
B.qv=s([51,49,48,32],t.t)
B.qa=s([32,56,50,52],t.t)
B.o3=s([115,114,116,109],t.t)
B.bU=s([32,48,54,55],t.t)
B.q4=s([32,54,109,102],t.t)
B.o6=s([116,109,118,32],t.t)
B.qi=s([32,97,102,101],t.t)
B.o5=s([116,108,112,32],t.t)
B.nP=s([110,116,108,99],t.t)
B.bO=s([114,32,101,115],t.t)
B.nC=s([108,32,101,115],t.t)
B.mN=s([105,32,101,115],t.t)
B.ro=s([B.ml,B.o1,B.or,B.nV,B.aO,B.ow,B.mC,B.nR,B.bS,B.bS,B.mO,B.pu,B.pt,B.mp,B.qF,B.oa,B.mr,B.nY,B.mn,B.mt,B.bI,B.qG,B.oj,B.os,B.qI,B.J,B.ov,B.pD,B.ou,B.q_,B.pR,B.qf,B.qd,B.mL,B.q0,B.qv,B.qa,B.o3,B.bU,B.q4,B.o6,B.qi,B.o5,B.nP,B.J,B.bO,B.bO,B.nC,B.mN,B.J,B.J,B.J,B.J],t.q)
B.rp=s([52,1105,51,54,56,53,55,48,57,1110,1118],t.t)
B.rq=s([32,111,100,97,105,108,114,109,121,116,99,112,119,115,102,103,104,98,110,101,107,117,118,120,49,106,51,50,56,52,122,53],t.t)
B.rr=s([53,121,224,236,57,242,48,249,106,233,120,237,243,250],t.t)
B.aQ=s([B.cV,B.cY,B.cW,B.cX,B.cU,B.d_,B.cZ,B.cT],t.dl)
B.c7=s([B.o,B.u,B.z,B.v,B.A,B.B,B.t,B.w,B.p],t.H)
B.rs=s([0,9,18,27,36,45,54,63,64,73,82,91,100,109,118,127,128,137,146,155,164,173,182,191,192,201,210,219,228,237,246,255,256,265,274,283,292,301,310,319,320,329,338,347,356,365,374,383,384,393,402,411,420,429,438,447,448,457,466,475,484,493,502,511],t.t)
B.kt=new A.a(4292598747)
B.ju=new A.a(4290164406)
B.iv=new A.a(4287730065)
B.hf=new A.a(4285361517)
B.fs=new A.a(4282927176)
B.rt=s([B.k,B.kt,B.ju,B.iv,B.hf,B.fs,B.ar,B.m],t.O)
B.ru=s([49,50,51,1105,52,53,56,55,54,57,48,1098],t.t)
B.rv=s([52,119,51,55,54,232,48,56,234,57,244,238,249,251,252,235,339,226,230,239,255],t.t)
B.rw=s([0,83,63,91,210,283,401,484],t.t)
B.rx=s([B.k,B.bs,B.m,B.aI,B.ab,B.ad,B.ax,B.T,B.aB,B.as,B.a8,B.ay,B.a7,B.a6,B.bk,B.a9],t.O)
B.ry=s([B.A,B.B,B.t,B.D,B.v,B.y,B.p],t.H)
B.qC=s([97,100,109,105],t.t)
B.pv=s([32,116,101,99],t.t)
B.ox=s([32,101,97,116],t.t)
B.qh=s([32,97,101,116],t.t)
B.o0=s([114,105,110,112],t.t)
B.mw=s([101,117,114,32],t.t)
B.nA=s([108,101,105,32],t.t)
B.nS=s([110,99,101,116],t.t)
B.op=s([32,100,101,97],t.t)
B.oq=s([32,101,103,97],t.t)
B.o4=s([115,116,110,114],t.t)
B.mG=s([101,97,32,114],t.t)
B.nM=s([110,114,32,105],t.t)
B.mJ=s([104,107,111,32],t.t)
B.of=s([117,110,108,99],t.t)
B.mF=s([101,97,32,105],t.t)
B.oe=s([117,101,116,32],t.t)
B.o2=s([115,101,112,102],t.t)
B.oo=s([223,114,98,99],t.t)
B.nU=s([111,101,105,117],t.t)
B.mD=s([101,97,111,117],t.t)
B.nL=s([110,114,108,103],t.t)
B.o8=s([116,228,117,110],t.t)
B.pA=s([32,48,49,50],t.t)
B.pT=s([32,49,48,56],t.t)
B.pP=s([32,48,55,51],t.t)
B.o9=s([116,32,101,111],t.t)
B.px=s([32,48,104,55],t.t)
B.oz=s([32,104,48,56],t.t)
B.q9=s([32,55,48,54],t.t)
B.bV=s([32,49,51,54],t.t)
B.pZ=s([32,51,49,52],t.t)
B.mA=s([101,32,116,105],t.t)
B.oB=s([32,105,116,101],t.t)
B.ok=s([117,32,116,115],t.t)
B.rz=s([B.qC,B.pv,B.ox,B.bH,B.qh,B.o0,B.mw,B.nA,B.nS,B.bN,B.op,B.oq,B.o4,B.bG,B.bI,B.mG,B.nM,B.mJ,B.of,B.mF,B.oe,B.o2,B.oo,B.nU,B.mD,B.nL,B.o8,B.pA,B.pT,B.pP,B.o9,B.px,B.oz,B.q9,B.bV,B.pZ,B.bV,B.mA,B.oB,B.bU,B.ok],t.q)
B.aZ=new A.bM(0,"left")
B.w1=new A.bM(1,"center")
B.w2=new A.bM(2,"right")
B.c8=s([B.aZ,B.w1,B.w2],A.a2("o<bM>"))
B.rA=s([32,1089,1084,1091,1088,1082,1077,1083,1085,1080,1103,1090,1073,1076,1074,1075,1095,1072,1079,1086,1099,1087,1081,1093,1078,1096,1102,1100,1101,1097,1094,1092],t.t)
B.yh=new A.dh(1,"v2")
B.r=new A.dh(2,"v3")
B.c9=new A.i("MCOimg v4 group is empty")
B.rB=new A.i("Ordered banked palette descriptor requires dynamicGlobal512")
B.rC=new A.i("Shared region palette is missing bi-color foreground")
B.i=new A.i("MCOimg v4 point is outside the coordinate range")
B.rD=new A.i("Invalid row-delta extended op")
B.rE=new A.i("Invalid MCOimg v4 text font size")
B.ca=new A.i("Invalid residual run lengths")
B.cb=new A.i("Invalid LZ pixel literal token")
B.rF=new A.i("Row-delta changes are not same-scalar")
B.rG=new A.i("Shared palette generation requires an active region plan cache")
B.cc=new A.i("Negative varuint")
B.rH=new A.i("MCOimg v4 raster encoding is not implemented yet")
B.rI=new A.i("No MCOimg v3 candidate")
B.rJ=new A.i("Duplicate local color")
B.rK=new A.i("Empty varuint sparse body")
B.rL=new A.i("Invalid pixel count")
B.cd=new A.i("MCOimg v4 palette reference is out of range")
B.ce=new A.i("Negative compact uint")
B.cf=new A.i("LZ pixel tokens do not fill the block")
B.rM=new A.i("Empty compact sparse palette")
B.rN=new A.i("MCOimg v4 path has too few points")
B.rO=new A.i("Shared-palette block has no pixels")
B.rP=new A.i("MCOimg v4 dot requires a stroke color")
B.rQ=new A.i("Empty compact sparse body")
B.rR=new A.i("Not a bi-color image")
B.cg=new A.i("MCOimg v3 container id does not fit")
B.rS=new A.i("Invalid compact row-delta op")
B.rT=new A.i("Shared bi-color mask requires one foreground color")
B.rU=new A.i("Shared varuint sparse has no foreground pixels")
B.ch=new A.i("Empty local palette")
B.rV=new A.i("Invalid local palette descriptor")
B.rW=new A.i(u.c)
B.aR=new A.i("Zero grayscale delta")
B.rX=new A.i("Unexpected v4 text")
B.rY=new A.i("Invalid v4 palette color")
B.rZ=new A.i("Invalid source bitstream length")
B.t_=new A.i("Invalid row-repeat geometry")
B.t0=new A.i("Hybrid region header flags are missing")
B.ci=new A.i("Invalid quadtree geometry")
B.t1=new A.i("Local palette is missing a color")
B.t2=new A.i("V4 bit field overflow")
B.cj=new A.i("Invalid LZ pixel match token")
B.ck=new A.i("MCOimg v3 container context does not fit")
B.t3=new A.i("MCOimg v4 raster layer cannot be nested in a group")
B.t4=new A.i("Invalid v3 region geometry")
B.t5=new A.i("Bank bitmap palette descriptor requires dynamicGlobal512")
B.t6=new A.i("MCOimg v4 area figure has duplicate control points")
B.t7=new A.i(u.h)
B.t8=new A.i("Bounded compact uint is out of range")
B.t9=new A.i("Shared compact sparse has no segments")
B.ta=new A.i(u.l)
B.tb=new A.i("Unexpected v4 path")
B.tc=new A.i("Common region header is missing")
B.td=new A.i("Invalid v4 canvas width")
B.te=new A.i("Unexpected v4 group")
B.cl=new A.i("Residual run lengths do not fill the input")
B.tf=new A.i("Invalid MCOimg v4 stroke width")
B.tg=new A.i("Invalid v4 bit field")
B.th=new A.i("Unsupported MCOimg v4 mode")
B.ti=new A.i("Invalid MCOimg v4 wave depth")
B.tj=new A.i("Adaptive bitplanes require at least one pixel")
B.cm=new A.i("Unexpected v4 raster layer")
B.tk=new A.i("Unsupported local palette descriptor")
B.tl=new A.i("Invalid MCOimg v4 text area width")
B.tm=new A.i("MCOimg v3 scan id does not fit")
B.tn=new A.i("Invalid row-delta decision")
B.to=new A.i("Shared region palette is missing")
B.cn=new A.i("Invalid bit length")
B.tp=new A.i("Image size must be 1..256 in both axes")
B.tq=new A.i("Invalid MCOimg v4 raster layer size")
B.tr=new A.i("Invalid v4 nonce")
B.ts=new A.i("Invalid row-delta geometry")
B.co=new A.i("Range compact uint is out of range")
B.tt=new A.i("Shared varuint sparse color is missing from palette")
B.tu=new A.i("Negative v4 compact uint")
B.tv=new A.i("Shared compact sparse color is missing from palette")
B.tw=new A.i("Invalid MCOimg v4 raster layer pixels")
B.tx=new A.i("Shared compact sparse has no foreground pixels")
B.ty=new A.i("Shared varuint sparse has no segments")
B.tz=new A.i("Empty varuint sparse palette")
B.tA=new A.i("Invalid v4 palette size")
B.tB=new A.i("Short bitplane runs do not fill the input")
B.tC=new A.i("Value does not fit bits")
B.cp=new A.i("Invalid bitplane run")
B.X=new A.i("Invalid local palette size")
B.tD=new A.i("Region cost requires at least one encoded block")
B.tE=new A.i("Invalid v4 canvas height")
B.tF=new A.i("Invalid compact row-delta geometry")
B.tG=new A.f("Varuint sparse color index out of range")
B.tH=new A.f("Non-zero MCOimg v4 padding")
B.tI=new A.f("Invalid v3 region")
B.tJ=new A.f("Unsupported compact row-delta op")
B.j=new A.f("MCOimg v4 coordinate is out of range")
B.tK=new A.f("Bank palette descriptor requires dynamicGlobal512")
B.tL=new A.f("Unknown dimension mode")
B.tM=new A.f("Compact sparse color index out of range")
B.tN=new A.f("Non-canonical v4 byte varuint")
B.tO=new A.f("Quadtree splits a single pixel")
B.tP=new A.f("Sparse bitplane position out of range")
B.tQ=new A.f("MCOimg v4 group contains too many figures")
B.tR=new A.f("Compact row-delta color index out of range")
B.tS=new A.f("Non-canonical extended square dimensions")
B.tT=new A.f("Non-canonical v4 bit varuint")
B.cq=new A.f("MCOimg v4 group repeat has no previous figure")
B.tU=new A.f("Non-zero padding bits")
B.tV=new A.f("Implicit white background is not valid for this container")
B.tW=new A.f("Invalid varuint sparse segment length")
B.tX=new A.f("Ordered banked palette contains an unused bank")
B.cr=new A.f("Invalid LZ pixel literal length")
B.tY=new A.f("V4 bit varuint is too long")
B.aS=new A.f("Quadtree requires horizontal scan")
B.tZ=new A.f("Shared palette color index out of range")
B.u_=new A.f("Invalid ordered banked palette bank index")
B.u0=new A.f("Shifted row-delta predictor cannot use virtual row")
B.u1=new A.f("Image size must be 1..256 in both axes")
B.u2=new A.f("Bank bitmap descriptor requires dynamicGlobal512")
B.u3=new A.f("Scan-independent v3 block must use compactBlock")
B.u4=new A.f("Non-canonical v4 compact uint")
B.u5=new A.f("Row-delta color index out of range")
B.u6=new A.f(u.h)
B.u7=new A.f("Invalid varuint RLE length")
B.u8=new A.f("Trailing v4 transport bytes")
B.u9=new A.f("Invalid v4 palette profile")
B.ua=new A.f("Range compact uint exceeds limit")
B.ub=new A.f("Non-canonical v4 extended square dimensions")
B.uc=new A.f("Invalid remaining bitplane run length")
B.ud=new A.f("Unknown row-delta row op")
B.ue=new A.f("Shifted compact predictor cannot use virtual row")
B.cs=new A.f("MCOimg v4 path bounds are outside the coordinate range")
B.uf=new A.f("Invalid sorted local palette size")
B.ug=new A.f("Empty bank bitmap palette")
B.uh=new A.f("Empty row-delta mask")
B.ui=new A.f("Empty MCOimg v4 style change")
B.uj=new A.f("V4 byte varuint is too long")
B.uk=new A.f("Compact row-delta position out of range")
B.ul=new A.f("Solid background color context is out of range")
B.um=new A.f("Invalid compact local palette")
B.un=new A.f("Varuint RLE color index out of range")
B.uo=new A.f("Single-bank palette contains too many colors")
B.up=new A.f("Invalid shared varuint sparse color")
B.aT=new A.f("Compact row-delta value out of range")
B.uq=new A.f("Invalid compact local palette size")
B.ur=new A.f("Not an MCOimg v4 text")
B.us=new A.f("Compact RLE shared palette index out of range")
B.ut=new A.f("Adaptive bitplane RLE exceeds pixel count")
B.uu=new A.f("Invalid solid rect count")
B.uv=new A.f("Shared compact sparse index out of range")
B.uw=new A.f("Sparse bitplane count exceeds pixel count")
B.ux=new A.f("Invalid compact row-delta geometry")
B.K=new A.f("Row-delta value out of range")
B.ct=new A.f("MCOimg v4 repeat has no previous figure")
B.uy=new A.f("Bank bitmap palette contains an empty bank")
B.uz=new A.f("MCOimg v4 repeat back has no matching figure")
B.uA=new A.f("MCOimg v4 mixed document has no raster layers")
B.uB=new A.f("Quadtree color index out of range")
B.uC=new A.f("Invalid shared varuint sparse segment length")
B.uD=new A.f("Compact sparse palette contains background")
B.uE=new A.f("Solid rect color index out of range")
B.uF=new A.f("Compact row-delta segment count exceeds row length")
B.uG=new A.f("Invalid shared varuint sparse segment count")
B.uH=new A.f("Invalid shared varuint sparse segment start")
B.uI=new A.f("Invalid row-delta change position")
B.uJ=new A.f("MCOimg v4 payload exceeds the decode budget")
B.uK=new A.f("Invalid compact row-delta segment")
B.uL=new A.f("Compact row-delta repeat exceeds row count")
B.uM=new A.f("Ordered banked descriptor requires dynamicGlobal512")
B.uN=new A.f("MCOimg v4 raster layer palette profile mismatch")
B.uO=new A.f("Unknown local palette descriptor")
B.uP=new A.f("compactBlock cannot be used with scan-dependent algorithms")
B.uQ=new A.f("Invalid compact sparse segment count")
B.uR=new A.f("Implicit white solid background must use zero context")
B.uS=new A.f("MCOimg v4 raster layer payload too short")
B.uT=new A.f("Invalid varuint sparse segment count")
B.uU=new A.f("Invalid varuint sparse segment start")
B.uV=new A.f("Invalid shared bi-color foreground")
B.uW=new A.f("Invalid shared varuint RLE length")
B.uX=new A.f("Invalid v3 region origin")
B.uY=new A.f("Bitplane color index out of range")
B.uZ=new A.f("Local color index out of range")
B.v_=new A.f("Invalid row-repeat geometry")
B.v0=new A.f("Duplicate local color")
B.v1=new A.f("Unknown v4 transport flags")
B.v2=new A.f("MCOimg v4 payload too short")
B.v3=new A.f("Varuint RLE shared palette index out of range")
B.v4=new A.f("Row-repeat color index out of range")
B.v5=new A.f("Invalid bounded compact uint limit")
B.v6=new A.f("Shared bi-color foreground equals background")
B.v7=new A.f("Invalid compact row-delta mask bounds")
B.cu=new A.f("Unexpected end of v4 bytes")
B.v8=new A.f("Invalid v3 region count")
B.v9=new A.f(u.c)
B.va=new A.f("Varuint is too long")
B.vb=new A.f("Non-canonical extended dimensions")
B.vc=new A.f("Invalid v3 delta region")
B.vd=new A.f("Non-canonical v4 medium dimensions")
B.ve=new A.f("Invalid local palette length prefix")
B.vf=new A.f("MCOimg v4 path point count exceeds payload")
B.vg=new A.f("LZ pixel color index out of range")
B.vh=new A.f("Row-delta change count exceeds row length")
B.vi=new A.f("Invalid bounded compact uint escape")
B.vj=new A.f("Invalid row-delta repeat run")
B.vk=new A.f("Invalid MCOimg v4 Base91 character")
B.vl=new A.f("Trailing payload bytes")
B.vm=new A.f("Non-canonical small square dimensions")
B.vn=new A.f("Invalid MCOimg v4 text alignment")
B.cv=new A.f("MCOimg v4 path coordinate is out of range")
B.vo=new A.f("Empty v4 target name")
B.vp=new A.f("Bounded compact uint exceeds limit")
B.vq=new A.f("Non-canonical medium dimensions")
B.vr=new A.f("Non-canonical v4 extended dimensions")
B.vs=new A.f("Ordered banked palette contains too many colors")
B.aU=new A.f("Unexpected end of v4 bits")
B.vt=new A.f(u.l)
B.vu=new A.f("Invalid bit length")
B.vv=new A.f("Invalid varuint sparse skip")
B.vw=new A.f("Unexpected end of bits")
B.vx=new A.f("MCOimg v4 groups are nested too deeply")
B.vy=new A.f("Invalid ordered banked palette mask")
B.vz=new A.f("Varuint sparse palette contains background")
B.vA=new A.f("Compact row-delta raw value out of range")
B.vB=new A.f("Invalid local palette range")
B.vC=new A.f("Adaptive bitplane color index out of range")
B.vD=new A.f("Compact RLE color index out of range")
B.vE=new A.f("MCOimg v4 repeat color run has no previous figure")
B.vF=new A.f("MCOimg v4 raster layer is only valid in mixed mode")
B.vG=new A.f("Invalid row-delta geometry")
B.vH=new A.f("Invalid MCOimg v4 ellipse depth")
B.vI=new A.f("Unknown row-delta extended op")
B.vJ=new A.f("Unexpected MCOimg v4 end inside group")
B.vK=new A.f("Invalid range compact uint limit")
B.aV=new A.f("Bitplane run exceeds remaining pixels")
B.aW=new A.f("Invalid local palette size")
B.vL=new A.f("LZ shared palette index out of range")
B.vM=new A.f("Invalid shared compact sparse segment count")
B.vN=new A.f("Shared compact sparse segment uses background")
B.vO=new A.f("Empty compact row-delta mask")
B.ag=new A.f("Invalid LZ pixel match")
B.vP=new A.f("Compact row-delta change count exceeds row length")
B.vQ=new A.f("MCOimg v3 payload too short")
B.vR=new A.f("Unknown bank palette descriptor")
B.vS=new A.f("Invalid row-delta segment")
B.vT=new A.f("Non-canonical v4 small square dimensions")
B.vU=new A.f("Invalid shared varuint sparse skip")
B.vV=new A.f("Compact row-delta first row value out of range")
B.vW=new A.f("Invalid local palette range count")
B.cw=new A.f("Bitplane RLE exceeds pixel count")
B.vX=new A.dj("Unsupported MCOimg v4 mode")
B.w_=new A.aW(null,0,1)
B.w0=new A.aW(null,null,1)
B.Q=new A.a8(0,"invalidInput")
B.cx=new A.a8(1,"unknownVersion")
B.w5=new A.a8(14,"invalidUtf8Fallback")
B.b_=new A.a8(15,"invalidRawUtf8")
B.a1=new A.a8(2,"unknownLanguage")
B.a2=new A.a8(3,"modelUnavailable")
B.cz=new A.a8(4,"unsupportedModelGeneration")
B.wb=new A.H(B.a1,"Unknown MCOtxt global language ID")
B.wc=new A.H(B.a2,"MCOtxt payload requires a language model unavailable in this build")
B.w3=new A.a8(12,"unknownExtendedControl")
B.wd=new A.H(B.w3,"Unknown MCOtxt extended control")
B.ai=new A.a8(11,"invalidShift")
B.we=new A.H(B.ai,"Duplicate MCOtxt SHIFT")
B.w7=new A.a8(5,"unexpectedEnd")
B.wf=new A.H(B.w7,"Unexpected end of MCOtxt bitstream")
B.cA=new A.a8(6,"invalidTop4Reference")
B.wg=new A.H(B.cA,"Invalid MCOtxt TOP4 reference")
B.w8=new A.a8(7,"invalidPrimaryId")
B.wh=new A.H(B.w8,"Invalid MCOtxt primary literal")
B.w9=new A.a8(8,"invalidExtensionId")
B.wi=new A.H(B.w9,"Invalid MCOtxt extension literal")
B.cy=new A.a8(10,"toggleWithoutLanguageB")
B.wj=new A.H(B.cy,"MCOtxt TOGGLE_LANGUAGE outside A/B context")
B.w6=new A.a8(16,"unsupportedExtendedHeader")
B.wk=new A.H(B.w6,"Unsupported MCOtxt extended language header")
B.wl=new A.H(B.Q,"Bit field overflow")
B.wm=new A.H(B.Q,"Invalid MCOtxt UTF8_RUN token")
B.w4=new A.a8(13,"invalidOtherLanguage")
B.wn=new A.H(B.w4,"Invalid MCOtxt SWITCH_OTHER_LANGUAGE")
B.wo=new A.H(B.a1,"MCOtxt extended Language A cannot be NONE")
B.wp=new A.H(B.Q,"Invalid bit field")
B.cB=new A.H(B.cA,"Invalid MCOtxt TOP4 rank")
B.wq=new A.H(B.ai,"MCOtxt SHIFT cannot be applied to this symbol")
B.wr=new A.H(B.ai,"MCOtxt stream ends after SHIFT")
B.ws=new A.H(B.a2,"MCOtxt SWITCH_OTHER_LANGUAGE references an unavailable model")
B.wt=new A.H(B.ai,"MCOtxt SHIFT must be followed by a language symbol")
B.wu=new A.H(B.cy,"MCOtxt TOGGLE_LANGUAGE without Language B")
B.wv=new A.H(B.a2,"Requested MCOtxt language model is unavailable")
B.wa=new A.a8(9,"invalidPunctuationId")
B.ww=new A.H(B.wa,"Invalid MCOtxt punctuation literal")
B.wx=new A.H(B.Q,"Invalid bit field length")
B.wy=new A.H(B.a1,"Invalid MCOtxt Language A")
B.wz=new A.H(B.a1,"Invalid MCOtxt Language B")
B.wA=new A.H(B.b_,"MCOtxt RAW_UTF8 padding bits must be zero")
B.wB=new A.H(B.Q,"Invalid bitLength")
B.wC=new A.H(B.b_,"MCOtxt RAW_UTF8 payload must be byte-aligned")
B.wD=new A.eC(!1)
B.yi=new A.eC(!0)
B.cC=new A.aj(0,"en")
B.cD=new A.aj(1,"ru")
B.cE=new A.aj(2,"fr")
B.cF=new A.aj(3,"de")
B.cG=new A.aj(4,"it")
B.cH=new A.aj(5,"uk")
B.cI=new A.aj(6,"be")
B.G=new A.cI(0,"start")
B.cJ=new A.cI(1,"afterPunctuation")
B.aj=new A.cI(2,"symbol")
B.wE=new A.aB(0,"en")
B.wF=new A.aB(1,"ru")
B.wG=new A.aB(2,"fr")
B.wH=new A.aB(3,"de")
B.wI=new A.aB(4,"it")
B.wJ=new A.aB(5,"uk")
B.wK=new A.aB(6,"be")
B.cK=new A.aB(7,"punctuation")
B.wL=new A.b2([1025,1105,1040,1072,1041,1073,1042,1074,1043,1075,1044,1076,1045,1077,1046,1078,1047,1079,1048,1080,1049,1081,1050,1082,1051,1083,1052,1084,1053,1085,1054,1086,1055,1087,1056,1088,1057,1089,1058,1090,1059,1091,1060,1092,1061,1093,1062,1094,1063,1095,1064,1096,1065,1097,1066,1098,1067,1099,1068,1100,1069,1101,1070,1102,1071,1103],t.E)
B.wM=new A.b2([65,97,66,98,67,99,68,100,69,101,70,102,71,103,72,104,73,105,74,106,75,107,76,108,77,109,78,110,79,111,80,112,81,113,82,114,83,115,84,116,85,117,86,118,87,119,88,120,89,121,90,122,192,224,200,232,201,233,204,236,205,237,210,242,211,243,217,249,218,250],t.E)
B.wN=new A.b2([65,97,66,98,67,99,68,100,69,101,70,102,71,103,72,104,73,105,74,106,75,107,76,108,77,109,78,110,79,111,80,112,81,113,82,114,83,115,84,116,85,117,86,118,87,119,88,120,89,121,90,122,192,224,194,226,198,230,199,231,200,232,201,233,202,234,203,235,206,238,207,239,212,244,217,249,219,251,220,252,338,339,376,255],t.E)
B.wO=new A.b2([1028,1108,1030,1110,1031,1111,1040,1072,1041,1073,1042,1074,1043,1075,1044,1076,1045,1077,1046,1078,1047,1079,1048,1080,1049,1081,1050,1082,1051,1083,1052,1084,1053,1085,1054,1086,1055,1087,1056,1088,1057,1089,1058,1090,1059,1091,1060,1092,1061,1093,1062,1094,1063,1095,1064,1096,1065,1097,1068,1100,1070,1102,1071,1103,1168,1169],t.E)
B.wP=new A.b2([65,97,66,98,67,99,68,100,69,101,70,102,71,103,72,104,73,105,74,106,75,107,76,108,77,109,78,110,79,111,80,112,81,113,82,114,83,115,84,116,85,117,86,118,87,119,88,120,89,121,90,122],t.E)
B.cL={}
B.wQ=new A.c5(B.cL,[],A.a2("c5<@,@>"))
B.wR=new A.b2([65,97,66,98,67,99,68,100,69,101,70,102,71,103,72,104,73,105,74,106,75,107,76,108,77,109,78,110,79,111,80,112,81,113,82,114,83,115,84,116,85,117,86,118,87,119,88,120,89,121,90,122,196,228,214,246,220,252,7838,223],t.E)
B.wS=new A.b2([1025,1105,1030,1110,1038,1118,1040,1072,1041,1073,1042,1074,1043,1075,1044,1076,1045,1077,1046,1078,1047,1079,1049,1081,1050,1082,1051,1083,1052,1084,1053,1085,1054,1086,1055,1087,1056,1088,1057,1089,1058,1090,1059,1091,1060,1092,1061,1093,1062,1094,1063,1095,1064,1096,1067,1099,1068,1100,1069,1101,1070,1102,1071,1103],t.E)
B.xJ=A.jj("qK")
B.xK=A.jj("qL")
B.xL=A.jj("D")
B.xM=A.jj("jY")
B.xN=new A.eR(!1)
B.xO=new A.eR(!0)
B.xP=new A.dF(0,0,0)
B.d0=new A.d2(B.cL,0,A.a2("d2<e>"))
B.xQ=new A.eS(B.d0,B.d0)
B.d2=new A.dJ(1,"rawUtf8")
B.xR=new A.dI(B.d2,null,null)
B.r8=s([],t.F)
B.r9=s([],t.J)
B.xS=new A.b8(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,B.r8,B.r9)
B.xT=new A.cO(B.cJ,null)
B.R=new A.cO(B.G,null)
B.xU=new A.aX(0,"top4")
B.xV=new A.aX(1,"primary")
B.xW=new A.aX(2,"punctuation")
B.xX=new A.aX(3,"extension")
B.y_=new A.aX(6,"switchOtherLanguage")
B.y1=new A.aX(9,"utf8Run")
B.xY=new A.aX(4,"shift")
B.b5=new A.al(B.xY,0,null,null)
B.xZ=new A.aX(5,"toggleLanguage")
B.y2=new A.al(B.xZ,0,null,null)
B.y0=new A.aX(8,"toggleCaseMode")
B.y3=new A.al(B.y0,0,null,null)
B.d1=new A.dJ(0,"mcotxt")
B.y4=new A.bk(0,"raw")
B.y5=new A.bk(1,"legacyRle")
B.y6=new A.bk(2,"shortRle")
B.y7=new A.bk(3,"constantZero")
B.y8=new A.bk(4,"constantOne")
B.y9=new A.bk(5,"sparseOne")
B.ya=new A.bk(6,"sparseZero")
B.d3=new A.bl(null,null,null,null,null)
B.b6=new A.cq(1,0,0,0)})();(function staticFields(){$.iC=null
$.aQ=A.c([],A.a2("o<D>"))
$.lu=null
$.kk=null
$.kj=null
$.ma=null
$.m5=null
$.mf=null
$.j5=null
$.je=null
$.k8=null
$.iI=A.c([],A.a2("o<j<D>?>"))
$.nf=A.t(A.a2("a0"),t.W)
$.nd=A.t(A.a2("a0"),A.a2("j<a>"))
$.kP=null
$.dq=A.t(A.a2("e6"),A.a2("f4"))
$.dr=A.t(t.N,A.a2("f3"))})();(function lazyInitializers(){var s=hunkHelpers.lazyFinal,r=hunkHelpers.lazy
s($,"qN","ml",()=>A.j9("_$dart_dartClosure"))
s($,"qM","jk",()=>A.j9("_$dart_dartClosure_dartJSInterop"))
s($,"r8","mD",()=>A.c([new J.en()],A.a2("o<dy>")))
s($,"qT","mo",()=>A.bw(A.iv({
toString:function(){return"$receiver$"}})))
s($,"qU","mp",()=>A.bw(A.iv({$method$:null,
toString:function(){return"$receiver$"}})))
s($,"qV","mq",()=>A.bw(A.iv(null)))
s($,"qW","mr",()=>A.bw(function(){var $argumentsExpr$="$arguments$"
try{null.$method$($argumentsExpr$)}catch(q){return q.message}}()))
s($,"qZ","mu",()=>A.bw(A.iv(void 0)))
s($,"r_","mv",()=>A.bw(function(){var $argumentsExpr$="$arguments$"
try{(void 0).$method$($argumentsExpr$)}catch(q){return q.message}}()))
s($,"qY","mt",()=>A.bw(A.lz(null)))
s($,"qX","ms",()=>A.bw(function(){try{null.$method$}catch(q){return q.message}}()))
s($,"r1","mx",()=>A.bw(A.lz(void 0)))
s($,"r0","mw",()=>A.bw(function(){try{(void 0).$method$}catch(q){return q.message}}()))
s($,"r4","mA",()=>A.oO(4096))
s($,"r2","my",()=>new A.iN().$0())
s($,"r3","mz",()=>new A.iM().$0())
s($,"r6","cY",()=>A.kc(B.xL))
s($,"ra","mE",()=>A.cH(B.rp,B.cI,B.r3,B.pd,B.p8,B.rg,B.wS,"dd23c2b82288e0a4452f237ccd905055974779e3cc5cc6f3d03be1b24e5bb1fd"))
s($,"rb","mF",()=>A.cH(B.qZ,B.cF,B.rf,B.qk,B.mH,B.rz,B.wR,"00b971288fee56f37535ce03b4ac0d8ebddfc12ecbd5ef282ab4b0f4a659f451"))
s($,"rc","mG",()=>A.cH(B.ri,B.cC,B.rq,B.pr,B.mK,B.qU,B.wP,"55988b3bb2a000adf6e768a8541df5a25fec1628b4ec661a10b577e3af8b3770"))
s($,"rd","mH",()=>A.cH(B.rv,B.cE,B.qn,B.qg,B.qK,B.ro,B.wN,"910c5821a202a9b35313a9b939355f09d1c4293fe2ed246fed0123639d379ccb"))
s($,"re","mI",()=>A.cH(B.rr,B.cG,B.r_,B.oC,B.qL,B.qM,B.wM,"f6d073a1d6ae6344eaac445b86fb8a454b276a740fd40651956b1ff28f5af270"))
s($,"rf","mJ",()=>A.cH(B.ru,B.cD,B.rA,B.pc,B.ny,B.qP,B.wL,"d123c4978a635bf1b26fe37261b7e96a0206b3ba15b2a80542e560f00d1eb193"))
s($,"rg","mK",()=>A.cH(B.r5,B.cH,B.qN,B.q2,B.p7,B.qY,B.wO,"949992c57156526843cdb9634c5c14bee23218878f116ef90be2a8497274c131"))
s($,"qO","kd",()=>A.cD([0,A.oN(A.c([$.mG(),$.mJ(),$.mH(),$.mF(),$.mI(),$.mK(),$.mE()],A.a2("o<aM>")),0)],t.S,A.a2("eD")))
s($,"qP","mn",()=>{var q,p,o=t.S
o=A.t(o,o)
for(q=0;q<38;++q){p=B.r2[q]
o.n(0,(p.a<<21|p.b)>>>0,p.c)}return o})
s($,"qQ","ke",()=>{var q,p=t.S
p=A.t(p,p)
for(q=0;q<32;++q)p.n(0,B.c4[q],q)
return p})
r($,"nN","mm",()=>A.n2().gex()&255)
s($,"r5","mB",()=>{var q,p=t.S
p=A.t(p,p)
for(q=0;q<91;++q)p.n(0,u.j.charCodeAt(q),q)
return p})
s($,"r7","mC",()=>B.dd)})();(function nativeSupport(){!function(){var s=function(a){var m={}
m[a]=1
return Object.keys(hunkHelpers.convertToFastObject(m))[0]}
v.getIsolateTag=function(a){return s("___dart_"+a+v.isolateTag)}
var r="___dart_isolate_tags_"
var q=Object[r]||(Object[r]=Object.create(null))
var p="_ZxYxX"
for(var o=0;;o++){var n=s(p+"_"+o+"_")
if(!(n in q)){q[n]=1
v.isolateTag=n
break}}v.dispatchPropertyName=v.getIsolateTag("dispatch_record")}()
hunkHelpers.setOrUpdateInterceptorsByTag({ArrayBuffer:A.cb,SharedArrayBuffer:A.cb,ArrayBufferView:A.du,DataView:A.eE,Uint8Array:A.cc})
hunkHelpers.setOrUpdateLeafTags({ArrayBuffer:true,SharedArrayBuffer:true,ArrayBufferView:false,DataView:true,Uint8Array:false})
A.bN.$nativeSuperclassTag="ArrayBufferView"
A.dK.$nativeSuperclassTag="ArrayBufferView"
A.dL.$nativeSuperclassTag="ArrayBufferView"
A.dt.$nativeSuperclassTag="ArrayBufferView"})()
Function.prototype.$1=function(a){return this(a)}
Function.prototype.$2=function(a,b){return this(a,b)}
Function.prototype.$0=function(){return this()}
Function.prototype.$3=function(a,b,c){return this(a,b,c)}
Function.prototype.$4=function(a,b,c,d){return this(a,b,c,d)}
Function.prototype.$1$1=function(a){return this(a)}
Function.prototype.$1$2=function(a,b){return this(a,b)}
convertAllToFastObject(w)
convertToFastObject($);(function(a){if(typeof document==="undefined"){a(null)
return}if(typeof document.currentScript!="undefined"){a(document.currentScript)
return}var s=document.scripts
function onLoad(b){for(var q=0;q<s.length;++q){s[q].removeEventListener("load",onLoad,false)}a(b.target)}for(var r=0;r<s.length;++r){s[r].addEventListener("load",onLoad,false)}})(function(a){v.currentScript=a
var s=A.qy
if(typeof dartMainRunner==="function"){dartMainRunner(s,[])}else{s([])}})})()
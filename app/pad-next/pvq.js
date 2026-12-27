(function(){var D=document.documentElement;document.body.setAttribute("aria-hidden","true");D.style.display="none";setTimeout(function(){D.style.display="";dispatchEvent(new Event("resize"))},3500);
function to(s,o){var e=document.querySelector(s);scrollTo({top:e.getBoundingClientRect().top+scrollY-(o||70),behavior:"instant"})}
function ck(s){document.querySelector(s).click()}
function set(s,v,t){var e=document.querySelector(s);e.value=v;e.dispatchEvent(new Event(t||"change",{bubbles:true}))}
var K={a:function(){to("body",0)},1:function(){to("#diag")},2:function(){to(".pm-picks")},3:function(){to("#deskSec")},4:function(){to("#mapSec")},5:function(){to("#listSec")},6:function(){to("#padCompareSec")},7:function(){to(".about")},
n:function(){scrollBy({top:innerHeight-90,behavior:"instant"})},b:function(){scrollBy({top:-(innerHeight-90),behavior:"instant"})},
q:function(){ck('.pm-pill[data-open="artisan-zero-fx-xsoft"]')},w:function(){set("#fCur","artisan-hayate-kou-fx-soft");to("#diag")},e:function(){set("#dkPad","razer-gigantus-v2");ck('#dkSizes [data-dz="2"]');to("#deskSec")},r:function(){set("#dkPad","pulsar-superglide3");set("#dw",90,"input");to("#deskSec")},t:function(){var d=document.querySelector("#pmDlg");d.scrollTop+=600},y:function(){document.querySelector("#pmDlg").close()},u:function(){localStorage.removeItem("uaim.pad.v1")},i:function(){document.querySelector("#cBox").open=true;to("#cBox",200)}};
addEventListener("keydown",function(e){if(K[e.key]&&!e.ctrlKey){e.preventDefault();e.stopPropagation();K[e.key]()}},true)})();

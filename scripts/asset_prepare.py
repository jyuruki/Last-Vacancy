"""Repackage Last Vacancy's supplied original data, textures and recordings for web.
No sound synthesis or replacement art. Read-only with respect to the Unreal source.
"""
from pathlib import Path
import re,json,subprocess,concurrent.futures,os
from PIL import Image
DEST=Path(__file__).resolve().parents[1]
ROOT=Path(os.environ.get('LAST_VACANCY_SOURCE',DEST/'source_handoff'))
PROJECT=ROOT/'work/MotelNight'
if not PROJECT.exists():raise SystemExit('Set LAST_VACANCY_SOURCE to the supplied source handoff directory.')
SRC=PROJECT/'Source/MotelNight'
ASSETS=DEST/'public/assets'
for d in ['audio','textures','models']:(ASSETS/d).mkdir(parents=True,exist_ok=True)
(DEST/'src').mkdir(exist_ok=True)

def split_fields(line):
 out=[];start=0;depth=0;quoted=False
 for i,c in enumerate(line):
  if c=='"' and (i==0 or line[i-1]!='\\'):quoted=not quoted
  if not quoted:
   if c in '{(':depth+=1
   elif c in '})':depth-=1
   elif c==',' and depth==0:out.append(line[start:i].strip());start=i+1
 out.append(line[start:].strip());return out
def value(v):
 if v.startswith('TEXT('):return v[6:-2]
 if v in ('true','false'):return v=='true'
 if '::' in v:return v.split('::')[-1].lower()
 if v.startswith('{'):return [float(x.strip().rstrip('f')) for x in v[1:-1].split(',')]
 n=float(v.rstrip('f'));return int(n) if n.is_integer() else n
guns=[]
keys=['id','name','upgradedName','magazine','damage','interval','reload','pellets','automatic','shot','spread','recoil','aimFov','burst','supportGrip','maxBodies','retainedDamage','kind']
for line in (SRC/'MotelArsenal.cpp').read_text().splitlines():
 if not line.strip().startswith('{TEXT('):continue
 line=line.strip().rstrip(',')[1:-1]
 g={'burst':1,'supportGrip':[1.3,-2.6,-1.2],'maxBodies':2,'retainedDamage':.38,'kind':'bullet'}
 g.update(dict(zip(keys,map(value,split_fields(line)))))
 g['category']='Wonder weapons' if g['kind']!='bullet' else 'Scatterguns' if g['pellets']>1 else 'Sidearms' if g['id'] in ['Pistol','Magnum','MachinePistol'] else 'Long guns'
 guns.append(g)
assert len(guns)==24
perks=[{'id':'Jug','name':'Juggernog','cost':1500,'color':'#ca4848','description':'Raise maximum health from 100 to 200.'},{'id':'Speed','name':'Speed Cola','cost':1000,'color':'#59af70','description':'Reload in 57% of the usual time.'},{'id':'Revive','name':'Quick Revive','cost':750,'color':'#5dbcca','description':'Get back on your feet once after a fatal hit.'},{'id':'DoubleTap','name':'Double Tap','cost':1250,'color':'#e9a044','description':'Double each shot’s damage.'}]
evo=[{'id':n,'name':n,'color':c,'description':d} for n,c,d in [('Incendiary','#ff4209','Ignite targets / spread embers / death burst'),('Electrical','#29c7ff','Arc and stun / extra links / discharge field'),('Kinetic','#ffde38','Punch through / retain energy / ricochet'),('Cryogenic','#78ffde','Chill targets / freeze / shatter burst'),('Explosive','#ff4a7a','Blast rounds / larger radius / secondary blast')]]
collection=(SRC/'MotelCollection.cpp').read_text()
designSection=collection[collection.index('static const TCHAR* Designs'):collection.index('return Designs')]
designs=[re.findall(r'TEXT\("([^"\n]+)"\)',line) for line in designSection.splitlines() if '{TEXT(' in line]
themes=['Outbreak','Containment','Aftermath','Singularity','BloodMoon','Relic','Inbetween','Vertigo','TerminalZero']
cases=[{'id':theme,'index':i,'name':{'BloodMoon':'Blood Moon','TerminalZero':'Terminal Zero','Inbetween':'The Inbetween'}.get(theme,theme)+' Case','finishes':designs[i],'texture':f'/assets/textures/{theme}.png'} for i,theme in enumerate(themes)]
rarities=[{'id':i,'name':n,'color':c,'probability':p} for i,(n,c,p) in enumerate(zip(['Common','Uncommon','Rare','Epic','Legendary','Mythic'],['#bdc2ba','#63cf94','#4fa1ff','#b869fa','#ff9e30','#ff455e'],[.55,.25,.12,.055,.02,.005]))]
consts={'sourceVersion':'0.24.0','startingHealth':100,'startingPoints':500,'boxCost':950,'packCost':2500,'packedDamageMultiplier':1.85,'packedMagazineMultiplier':2,'knifeDamage':114,'knifeReach':1.4,'knifeInterval':.46,'careerLevelThresholdBase':400,'masteryKillGoals':[100,500,1000,5000,10000],'masteryTitles':['Service ribbon','Veteran','Gold','Obsidian','Black star']}
text="import { assetUrl } from './assets-manifest.js';\n// Ported from the supplied Last Vacancy 0.24.0 Unreal project. Values are original.\n"
for name,data in [('WEAPONS',guns),('PERKS',perks),('EVOLUTIONS',evo),('CASES',cases),('RARITIES',rarities),('SOURCE_CONSTANTS',consts)]:
 text+=f'export const {name} = '+json.dumps(data,ensure_ascii=False,indent=2)
 text+='.map(item=>({...item,texture:assetUrl(item.texture)}));\n' if name=='CASES' else ';\n'
text+="export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map(w => [w.id,w]));\nexport const KNIFE_SHAPES = ['Service knife','Clip point','Harbor cleaver','Talon','Deck dirk','Recurve'];\n"
(DEST/'src/data.js').write_text(text)

textures={}
sources={
 'GuestPrint':'ArtSource/Atlas/T_GuestPrint.png','TowerPrint':'ArtSource/Atlas/T_TowerPrint.png','LinePrint':'ArtSource/Atlas/T_LinePrint.png',
 'SundownNight':'ArtSource/Skies/SundownNight.png','BlackwaterNight':'ArtSource/Skies/BlackwaterNight.png','PalmCourtDusk':'ArtSource/Mall/PalmCourtDusk.png','PalmCourtNoon':'ArtSource/Mall/PalmCourtNoon.png','TimberlineSky':'ArtSource/Nature/TimberlineSky.png','HarborSky':'ArtSource/Ferry/HarborSky.png',
 'Owl':'ArtSource/Signs/Owl.png','Service':'ArtSource/Signs/Service.png','BlueRibbon':'ArtSource/Signs/BlueRibbon.png','Western':'ArtSource/Signs/Western.png',
 'ForestFloor':'ArtSource/Nature/ForestFloor.png','TrailGrain':'ArtSource/Nature/TrailGrain.png','AlpineGranite':'ArtSource/Nature/AlpineGranite.png','ReserveTrailhead':'ArtSource/Nature/ReserveTrailhead.png',
 'ResidentCotton':'ArtSource/Residents/ResidentCotton.png','ResidentLeather':'ArtSource/Residents/ResidentLeather.png','ResidentWound':'ArtSource/Residents/ResidentWound.png','ResidentPallor':'ArtSource/Residents/ResidentPallor.png','StalkerDermis':'ArtSource/Residents/StalkerDermis.png','StalkerDermisNormal':'ArtSource/Residents/StalkerDermisNormal.png',
 'MotelTimber':'ArtSource/Materials/MotelTimber.png','MotelPlaster':'ArtSource/Materials/MotelPlaster.png','MotelAggregate':'ArtSource/Materials/MotelAggregate.png','MotelOxide':'ArtSource/Materials/MotelOxide.png',
 'WearMask':'ArtSource/Finishes/WearMask.png','ArsenalSurface':'../ArsenalPrep/Converted/T_ArsenalSurface.png','WonderFinish':'ArtSource/Wonder/T_WonderFinish.png','WonderGlow':'ArtSource/Wonder/T_WonderGlow.png',
}
sources.update({theme:('ArtSource/Atlas/' if i>=6 else 'ArtSource/Finishes/')+theme+'.png' for i,theme in enumerate(themes)})
sources.update({'PistolBase':'../../PortableExports/Weapons/Pistol/Textures/T_Pistol_D.tga','PistolNormal':'../../PortableExports/Weapons/Pistol/Textures/T_Pistol_N.tga','RifleBase':'../../PortableExports/Weapons/Rifle/Textures/T_Rifle_BC.tga','RifleNormal':'../../PortableExports/Weapons/Rifle/Textures/T_Rifle_N.tga'})
for key,relative in sources.items():
 p=PROJECT/relative
 if not p.exists():print('MISSING TEXTURE',p);continue
 with Image.open(p) as img:
  img=img.convert('RGBA') if img.mode=='RGBA' else img.convert('RGB')
  img.thumbnail((2048,1024) if any(s in key for s in ['Sky','Night','Dusk','Noon']) else (1024,1024))
  ext='jpg' if any(s in key for s in ['Sky','Night','Dusk','Noon']) else 'png'
  filename=key+'.'+ext
  if ext=='jpg':img.convert('RGB').save(ASSETS/'textures'/filename,quality=88,optimize=True)
  else:img.save(ASSETS/'textures'/filename,optimize=True)
  textures[key]='/assets/textures/'+filename

audioNames=set(g['shot'] for g in guns)
audioNames.update(n+'Pack' for n in list(audioNames))
audioNames.update(['Reload','ReloadLong','Pump','Empty','Buy','Drink','Door','Power','KnifeDraw','KnifeFlesh','KnifeSever','Impact_1','Impact_2','Impact_3','ImpactHard','Wave','BoxJingle','PackJingle','Upgrade','Power','Box','Buff','DeckWash','TimberlineBirds','MenuHover','MenuConfirm','MenuBack','MenuNotice','NukeBoom','RelaySnap','BloomHit','BladeClang','TimberlineCreek','ZombieHunt_IdleMoans','ZombieClose_Growl','ZombieHunt_1','ZombieHunt_2','ZombieClose_1','ZombieClose_2','ZombieStrike_1','ZombieHurt_1','ZombieDeath_1','Step_1','Step_2','Step_3','RailChime','RailBrake','ServiceRing'])
audioNames.update('Field'+name for name in ['Singularity','Rewind','Hijacker','Horizon','Architect','Harvester','Fracture','PatientZero'])
audio={}
def encode(name):
 source=PROJECT/'AudioCredits/SourceAudio'/f'{name}.wav'
 if not source.exists():source=PROJECT/'AudioCredits/Atlas'/f'{name}.wav'
 if not source.exists():return name,None
 dest=ASSETS/'audio'/f'{name}.mp3'
 r=subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(source),'-map_metadata','-1','-ar','44100','-b:a','112k',str(dest)],capture_output=True)
 if r.returncode:print(name,r.stderr.decode());return name,None
 return name,'/assets/audio/'+dest.name
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
 for name,url in pool.map(encode,sorted(audioNames)):
  if url:audio[name]=url
  else:print('MISSING AUDIO',name)
audio.update({g['id']:audio[g['shot']] for g in guns})
for alias,name in {'reload':'Reload','empty':'Empty','buy':'Buy','door':'Door','wave':'Wave','case':'BoxJingle','zombie':'ZombieHunt_IdleMoans','zombieClose':'ZombieClose_Growl','hurt':'ZombieHurt_1','knife':'KnifeDraw','knifeHit':'KnifeFlesh','step':'Step_1','ambient':'TimberlineCreek','Impact':'Impact_1','Switch':'Power','PackRoll':'Upgrade'}.items():
 if name in audio:audio[alias]=audio[name]
manifest='// Original art and externally recorded audio from the supplied source project.\n'
manifest+='export const assetUrl = path => (import.meta.env?.BASE_URL || "./") + path.replace(/^\\/+/, "");\n'
manifest+='const resolveAssetPaths = object => Object.fromEntries(Object.entries(object).map(([key,path])=>[key,assetUrl(path)]));\n'
for name,obj in [('TEXTURES',textures),('AUDIO',audio),('MODELS',{g['id']:f'/assets/models/{g["id"]}.glb' for g in guns})]:manifest+=f'export const {name} = resolveAssetPaths('+json.dumps(obj,indent=2)+');\n'
(DEST/'src/assets-manifest.js').write_text(manifest)
credits='LAST VACANCY — BROWSER PORT\n\nOriginal Last Vacancy game data and art supplied by its creator.\nThis browser port converts original weapon FBX files to glTF, original textures to browser formats, and original mastered recordings to MP3. No new music or sound synthesis.\n\n'
for p in [PROJECT/'AudioCredits/Arsenal-Art.txt',PROJECT/'AudioCredits/Audio-Credits.txt',PROJECT/'AudioCredits/Atlas/sources.txt',PROJECT/'ArtSource/Service/Environment-Credits.txt']:
 if p.exists():credits+='\n'+p.read_text(encoding='utf-8-sig')+'\n'
(DEST/'public/CREDITS.txt').write_text(credits)
print('Prepared',len(guns),'weapons,',len(textures),'textures,',len(audio),'audio keys')

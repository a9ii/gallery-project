<?php
declare(strict_types=1);

// عدّل النطاقات قبل النشر. لا تضع بيانات سرية في الواجهة.
const API_URL = 'https://api.example.com/api.php';
const ORIGINS = ['https://gallery.example.com','https://my-gallery.pages.dev'];
const DEVELOPMENT = false;
const ALBUMS = __DIR__.'/albums';
const CACHE = __DIR__.'/cache';
const TTL = 60;
const MAX_BYTES = 52428800;
const MAX_PIXELS = 48000000;
const LIMITS = ['json'=>240,'media'=>2400,'render'=>480]; // per minute, 0 disables
const WIDTHS = [160,320,520,640,960,1280,1600,2000];
const TYPES = ['jpg'=>'jpeg','jpeg'=>'jpeg','png'=>'png','gif'=>'gif','webp'=>'webp','avif'=>'avif'];
const PROCESSOR = 'v3';
ini_set('display_errors','0');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('Vary: Origin');
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");

function respond(mixed $data, ?array $meta=null, ?string $error=null, int $status=200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    if ($_SERVER['REQUEST_METHOD']!=='HEAD') echo json_encode([
        'success'=>!$error,'data'=>$data,'meta'=>$meta,'error'=>$error?['code'=>$error]:null
    ], JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
    exit;
}
function fail(int $status,string $code): never { respond(null,null,$code,$status); }
set_exception_handler(function(Throwable $e){
    error_log((string)$e);
    fail(500,'INTERNAL');
});
function number(string $key,int $default,int $max): int {
    $n=filter_var($_GET[$key]??$default,FILTER_VALIDATE_INT);
    if (!$n || $n<1 || $n>$max) fail(400,'INVALID_NUMBER');
    return $n;
}
function locked(string $key, callable $work): mixed {
    // Fixed pool of locks to prevent lock-file accumulation.
    $h=fopen(CACHE.'/metadata/'.substr(hash('sha256',$key),0,2).'.lock','c');
    if (!$h || !flock($h,LOCK_EX)) fail(503,'CACHE_BUSY');
    try { return $work(); } finally { fclose($h); }
}
function atomic(string $file, callable $write): void {
    $temp=$file.'.'.bin2hex(random_bytes(6)).'.tmp';
    try {
        if (!$write($temp) || !filesize($temp) || !rename($temp,$file)) throw new RuntimeException('Cache write failed');
    } finally { if (is_file($temp)) unlink($temp); }
}
function limitRate(string $type): void {
    if (!LIMITS[$type]) return;
    $file=CACHE.'/metadata/'.hash('sha256',$type.$_SERVER['REMOTE_ADDR']).'.rate';
    locked($file,function() use($file,$type){
        $now=time();
        $count=is_file($file) && intdiv(filemtime($file),60)===intdiv($now,60)?(int)file_get_contents($file):0;
        if ($count>=LIMITS[$type]) {
            header('Retry-After: '.(60-$now%60));
            fail(429,'RATE_LIMIT');
        }
        if (!file_put_contents($file,(string)($count+1))) fail(503,'CACHE_WRITE');
    });
}
function encodeId(string $s): string { return rtrim(strtr(base64_encode($s),'+/','-_'),'='); }
function validName(string $s): bool {
    return $s!=='' && $s[0]!=='.' && strlen($s)<=255 && !str_contains($s,chr(92))
        && preg_match('~^[^/\x00-\x1f\x7f]+$~uD',$s)===1;
}
function decodeId(string $id): string {
    $name=base64_decode(strtr($id,'-_','+/'),true);
    if ($name===false || !validName($name) || encodeId($name)!==$id) fail(400,'INVALID_ID');
    return $name;
}
function child(string $parent,string $name): ?string {
    $path=$parent.'/'.$name;
    if (!validName($name) || is_link($path) || realpath($path)!==$path || !is_readable($path)) return null;
    return $path;
}
function inspectFile(string $dir,string $name,bool $direct=false): ?array {
    $codec=TYPES[strtolower(pathinfo($name,PATHINFO_EXTENSION))]??null;
    $path=child($dir,$name);
    if (!$path || !is_file($path)) return null;
    $size=filesize($path);
    if ($size>MAX_BYTES) return $direct?fail(413,'TOO_LARGE'):null;
    $info=$codec?@getimagesize($path):false;
    if (!$info || !$info[0] || !$info[1] || $info['mime']!=='image/'.$codec) return $direct?fail(415,'INVALID_IMAGE'):null;
    if ($info[0]*$info[1]>MAX_PIXELS || max($info[0],$info[1])>32000) return $direct?fail(413,'PIXELS'):null;
    $o=$codec==='jpeg' && function_exists('exif_read_data')?(int)(@exif_read_data($path,'IFD0')['Orientation']??1):1;
    [$w,$h]=$o>=5?[$info[1],$info[0]]:[$info[0],$info[1]];
    return ['name'=>$name,'width'=>$w,'height'=>$h,'orientation'=>$o,'mimeType'=>$info['mime'],
        'fileSize'=>$size,'time'=>filemtime($path),'change'=>filectime($path)];
}
function indexPath(string $dir): string { return CACHE.'/metadata/'.hash('sha256',$dir.PROCESSOR.MAX_BYTES.MAX_PIXELS).'.json'; }
function indexAlbum(string $dir): array {
    $file=indexPath($dir);
    return locked($file,function() use($dir,$file){
        clearstatcache();
        if (is_file($file) && time()-filemtime($file)<TTL && filemtime($dir)<=filemtime($file)){
            $cached=json_decode(file_get_contents($file),true);
            if (is_array($cached)) return $cached;
        }
        $items=[];
        foreach (scandir($dir) as $name) {
            if ($name[0]==='.' || !isset(TYPES[strtolower(pathinfo($name,PATHINFO_EXTENSION))])) continue;
            if ($row=inspectFile($dir,$name)) $items[encodeId($name)]=$row;
        }
        atomic($file,fn($tmp)=>file_put_contents($tmp,json_encode($items,JSON_THROW_ON_ERROR)));
        return $items;
    });
}
function version(array $r): string {
    return substr(hash('sha256',implode('-',[$r['time'],$r['change'],$r['fileSize'],PROCESSOR])),0,20);
}
function photo(string $album,array $r): array {
    $id=encodeId($r['name']);
    $version=version($r);
    $url=fn($action)=>API_URL.'?'.http_build_query(['action'=>$action,'album'=>$album,'id'=>$id,'v'=>$version]);
    $r+=['id'=>$id,'albumId'=>$album,'modifiedAt'=>gmdate('c',$r['time']),
        'aspectRatio'=>$r['width']/$r['height'],'version'=>$version,
        'thumbnailUrl'=>$url('thumb').'&w=520','previewUrl'=>$url('thumb').'&w=1600',
        'originalUrl'=>$url('image'),'downloadUrl'=>$url('download')];
    unset($r['time'],$r['orientation'],$r['change']);
    return $r;
}
function summary(string $dir,array $items): array {
    $name=basename($dir);
    $id=encodeId($name);
    $time=filemtime($dir);
    return ['id'=>$id,'name'=>$name,'imageCount'=>count($items),'time'=>$time,'modifiedAt'=>gmdate('c',$time),
        'cover'=>photo($id,$items[encodeId('cover.png')]??reset($items))];
}
function ordered(array $rows): array {
    $q=trim($_GET['search']??'');
    $sort=$_GET['sort']??'time';
    $order=$_GET['order']??'desc';
    if (!in_array($sort,['time','name','fileSize'],true) || !in_array($order,['asc','desc'],true)) fail(400,'SORT');
    if ($q!=='') $rows=array_filter($rows,fn($r)=>mb_stripos($r['name'],$q,0,'UTF-8')!==false);
    uasort($rows,function($a,$b)use($sort,$order){
        $cmp=$sort==='name'?strnatcmp(mb_strtolower($a['name']),mb_strtolower($b['name'])):
            (($a[$sort]??0)<=>($b[$sort]??0));
        return ($order==='asc'?$cmp:-$cmp) ?: strcmp($a['name'],$b['name']);
    });
    return $rows;
}
function listing(array $rows,string $album=''): never {
    $rows=ordered($rows);
    $page=number('page',1,1000000);
    $limit=number('limit',$album===''?24:48,120);
    $total=count($rows);
    $slice=array_values(array_slice($rows,($page-1)*$limit,$limit));
    if ($album!=='') $slice=array_map(fn($r)=>photo($album,$r),$slice);
    respond($slice,compact('page','limit','total')+['totalPages'=>(int)ceil($total/$limit),'hasMore'=>$total>$page*$limit]);
}
function thumbnail(string $source,array $r,int $requested): array {
    if (!in_array($requested,WIDTHS,true)) fail(400,'WIDTH');
    $format=function_exists('imagewebp')?'webp':'png';
    $key=hash('sha256',$source.'|'.version($r).'|'.$requested.$format);
    $file=CACHE.'/thumbs/'.$key.'.'.$format;
    if (!is_file($file)) {
        limitRate('render');
        locked($file,function()use($file,$source,$r,$requested,$format){
            clearstatcache();
            if (is_file($file)) return;
            $w=min($requested,$r['width']);
            $h=max(1,(int)round($w*$r['height']/$r['width']));
            $budget=ini_parse_quantity(ini_get('memory_limit'));
            $estimate=$r['width']*$r['height']*($r['orientation']>1?12:6)+$w*$h*9+16777216;
            if ($estimate>min(536870912,$budget<0?PHP_INT_MAX:$budget-memory_get_usage(true))) fail(413,'MEMORY_LIMIT');
            $decoder='imagecreatefrom'.substr($r['mimeType'],6);
            $img=function_exists($decoder)?@$decoder($source):false;
            if (!$img && class_exists('Imagick')) {
                try {
                    $im=new Imagick();
                    $im->setResourceLimit(Imagick::RESOURCETYPE_MEMORY,67108864);
                    $im->setResourceLimit(Imagick::RESOURCETYPE_MAP,67108864);
                    $im->readImageBlob(file_get_contents($source));
                    $im->setIteratorIndex(0);
                    $im->setImageFormat('png');
                    $img=imagecreatefromstring($im->getImageBlob());
                    $im->clear();
                } catch(Throwable $e) { error_log($e->getMessage()); }
            }
            if (!$img) fail(415,'CODEC_UNAVAILABLE');
            $o=$r['orientation'];
            if (in_array($o,[2,5,7])) imageflip($img,IMG_FLIP_HORIZONTAL);
            if ($o===4) imageflip($img,IMG_FLIP_VERTICAL);
            $angle=match($o){3=>180,5,8=>90,6,7=>-90,default=>0};
            if ($angle) $img=imagerotate($img,$angle,0);
            $out=imagecreatetruecolor($w,$h);
            imagealphablending($out,false);
            imagesavealpha($out,true);
            imagecopyresampled($out,$img,0,0,0,0,$w,$h,imagesx($img),imagesy($img));
            atomic($file,fn($tmp)=>$format==='webp'?imagewebp($out,$tmp,$requested<=960?79:84):imagepng($out,$tmp,6));
        });
    }
    return [$file,'image/'.$format];
}
function media(string $dir,string $name,string $action): never {
    $r=inspectFile($dir,$name,true)??fail(404,'PHOTO_MISSING');
    $path=$dir.'/'.$name;
    $mime=$r['mimeType'];
    if ($action==='thumb') [$path,$mime]=thumbnail($path,$r,number('w',520,2000));
    $tag='"'.hash('sha256',$path.version($r)).'"';
    $date=gmdate('D, d M Y H:i:s',filemtime($path)).' GMT';
    header('ETag: '.$tag);
    header('Last-Modified: '.$date);
    header('Cache-Control: '.(($_GET['v']??'')===version($r)?'public, max-age=31536000, immutable':'public, no-cache'));
    if (isset($_SERVER['HTTP_IF_NONE_MATCH'])?$_SERVER['HTTP_IF_NONE_MATCH']===$tag:($_SERVER['HTTP_IF_MODIFIED_SINCE']??'')===$date){
        http_response_code(304); exit;
    }
    if ($action!=='thumb') header('Content-Disposition: '.($action==='download'?'attachment':'inline').
        "; filename=\"photo.".substr($mime,6)."\"; filename*=UTF-8''".rawurlencode($name));
    header('Content-Type: '.$mime);
    header('Content-Length: '.filesize($path));
    if ($_SERVER['REQUEST_METHOD']==='GET') readfile($path);
    exit;
}

$origin=$_SERVER['HTTP_ORIGIN']??'';
$allowed=DEVELOPMENT?array_merge(ORIGINS,['http://localhost:5173','http://127.0.0.1:5173']):ORIGINS;
if ($origin!=='') {
    if (!in_array($origin,$allowed,true)) fail(403,'ORIGIN');
    header('Access-Control-Allow-Origin: '.$origin);
    header('Access-Control-Expose-Headers: Retry-After, Content-Disposition, ETag');
}
header('Allow: GET, HEAD, OPTIONS');
if ($_SERVER['REQUEST_METHOD']==='OPTIONS'){
    header('Access-Control-Allow-Methods: GET, HEAD, OPTIONS');
    header('Access-Control-Allow-Headers: If-None-Match, If-Modified-Since, Content-Type');
    http_response_code(204); exit;
}
if (!in_array($_SERVER['REQUEST_METHOD'],['GET','HEAD'])) fail(405,'METHOD');
foreach ($_GET as $k=>$v) {
    if (!in_array($k,['action','album','id','search','sort','order','page','limit','w','v'],true)
        || !is_string($v) || strlen($v)>360 || !preg_match('//u',$v)) fail(400,'PARAMETER');
}
foreach (['metadata','thumbs'] as $sub) {
    $folder=CACHE.'/'.$sub;
    if ((!is_dir($folder) && !@mkdir($folder,0750,true) && !is_dir($folder)) || !is_writable($folder)) fail(503,'CACHE');
    if (random_int(1,80)===1) {
        $d=opendir($folder);
        for ($i=0;$i<64 && ($f=readdir($d))!==false;$i++){
            if (preg_match('/^[a-f0-9]{64}\.(rate|json|webp|png)$/D',$f,$m) && @filemtime("$folder/$f")<time()-($m[1]==='rate'?3600:2592000)) @unlink("$folder/$f");
        }
        closedir($d);
    }
}
$action=$_GET['action']??'';
$binary=in_array($action,['image','thumb','download'],true);
limitRate($binary?'media':'json');
$root=realpath(ALBUMS);
if (!$root || !is_readable($root) || !extension_loaded('gd') || !extension_loaded('mbstring')) fail(503,'INSTALLATION');
if (isset($_GET['v']) && !preg_match('/^[0-9a-f]{20}$/D',$_GET['v'])) fail(400,'VERSION');
if ($action==='health') respond(['status'=>'ok']);
if ($action==='albums'){
    if (($_GET['sort']??'')==='fileSize') fail(400,'SORT');
    $rows=[];
    foreach (scandir($root) as $name){
        $dir=child($root,$name);
        if (!$dir || !is_dir($dir)) continue;
        $summary=CACHE.'/metadata/'.hash('sha256','cover'.$dir.PROCESSOR.API_URL.MAX_BYTES.MAX_PIXELS).'.json';
        if (is_file($summary) && time()-filemtime($summary)<TTL && filemtime($dir)<=filemtime($summary)) {
            $cached=json_decode(file_get_contents($summary),true);
            if (is_array($cached)) {
                if ($cached) $rows[]=$cached;
                continue;
            }
        }
        $items=indexAlbum($dir);
        $data=$items?summary($dir,$items):[];
        unset($items);
        atomic($summary,fn($tmp)=>file_put_contents($tmp,json_encode($data,JSON_THROW_ON_ERROR)));
        touch($summary,filemtime(indexPath($dir)));
        if ($data) $rows[]=$data;
    }
    listing($rows);
}
if (!$binary && !in_array($action,['album','images','image-info'],true)) fail(400,'ACTION');
$album=($action==='album'?$_GET['id']??'':$_GET['album']??'');
$dir=child($root,decodeId($album));
if (!$dir || !is_dir($dir)) fail(404,'ALBUM_MISSING');
$id=$_GET['id']??'';
if ($binary) media($dir,decodeId($id),$action);
$items=indexAlbum($dir);
if ($action==='album') respond($items?summary($dir,$items):fail(404,'EMPTY_ALBUM'));
if ($action==='images') listing($items,$album);
$name=decodeId($id);
$rows=ordered($items);
if (!isset($rows[$id]) || !child($dir,$name)) fail(404,'PHOTO_MISSING');
$keys=array_keys($rows);
$keys=array_map('strval',$keys);
$index=array_search($id,$keys,true);
$total=count($keys);
$near=fn($delta)=>photo($album,$rows[$keys[($index+$delta+$total)%$total]]);
respond(photo($album,$rows[$id]),compact('index','total')+['prev'=>$near(-1),'next'=>$near(1)]);

/*
@Name: 中国联通 自动签到（Loon 版）
@Desc: 请求阶段抓取 Cookie，Cron 定时执行签到
@Note: 需配合 Loon 配置：
  [Script]
  request if ${url} ~= /^https?:\/\/activity\.10010\.com\// then script("unicom_signin.js") with tag="联通 抓Cookie", timeout=300
  cron "30 8 * * *" then script("unicom_signin.js") with tag="联通 签到", timeout=600
  [Mitm]
  hostname = activity.10010.com
*/

const NAME = '中国联通签到';
const STORE_KEY = 'unicom_cookie_v1';
const SIGN_URL = 'https://activity.10010.com/sixPalaceGridTurntableLottery/signin/daySign';

// ---- 模式1：请求阶段抓包，保存 Cookie ----
if (typeof $request !== 'undefined' && $request) {
  var hdrs = $request.headers || {};
  var ck = '';
  Object.keys(hdrs).forEach(function (k) {
    if (k.toLowerCase() === 'cookie') ck = hdrs[k];
  });
  if (ck) {
    $persistentStore.write(ck, STORE_KEY);
    $notification.post(NAME, 'Cookie 已保存', '下次任务运行将自动使用新 Cookie');
  }
  $done({});
} else {
  // ---- 模式2：Cron 定时签到 ----
  var cookie = $persistentStore.read(STORE_KEY) || '';
  if (!cookie) {
    $notification.post(NAME, '请先抓包', '打开联通 App 进入积分界面触发一次请求');
    $done();
  } else {
    $httpClient.post({
      url: SIGN_URL,
      headers: {
        'Host': 'activity.10010.com',
        'Accept': 'application/json, text/plain, */*',
        'Content-Type': 'application/x-www-form-urlencoded',
        'Origin': 'https://img.client.10010.com',
        'Referer': 'https://img.client.10010.com/',
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ' +
          'AppleWebKit/605.1.15 (KHTML, like Gecko) ' +
          'unicom{version:iphone_c@12.1000};ltst;OSVersion/26.4.2',
        'Cookie': cookie
      },
      body: 'shareCl=&shareCode='
    }, function (err, resp, data) {
      if (err) {
        $notification.post(NAME, '网络错误', String(err));
        return $done();
      }
      try {
        var d = JSON.parse(data);
        if (d.code === '0000') {
          var info = d.data || {};
          var desc = info.statusDesc || '签到成功';
          var prize = info.redSignMessage || '';
          $notification.post(NAME, desc, prize);
        } else {
          $notification.post(NAME, '签到失败', 'code=' + d.code + ' ' + (d.desc || ''));
        }
      } catch (e) {
        $notification.post(NAME, '解析失败', String(data).slice(0, 80));
      }
      $done();
    });
  }
}

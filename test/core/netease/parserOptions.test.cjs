const test = require('node:test')
const assert = require('node:assert/strict')
const neteaseModule = require('../../helpers/netease-module.cjs')

const block = (blockCode, resources) => ({ blockCode, creatives: [{ resources }] })
const home = (homepageBlocks, pcBlocks = []) => neteaseModule(async url => {
  if (new URL(url).pathname === '/eapi/batch') {
    return {
      statusCode: 200,
      body: {
        '/api/homepage/block/page': { data: { blocks: homepageBlocks } },
        '/api/pc/customize/block/page': { data: { blocks: pcBlocks } },
      },
    }
  }
  // PC 定制歌单会补取缺少的封面，这里让摘要也没有图片。
  return { statusCode: 200, body: { code: 200 } }
})

test('getHomeRecommendation：收够歌曲后不再解析后面的资源', async() => {
  const songs = Array.from({ length: 6 }, (_, i) => ({ id: i + 1, name: `song-${i + 1}` }))
  const service = home([block('HOMEPAGE_BLOCK_STYLE_RCMD', [
    { songDatas: songs },
    { songData: { id: 999, name: 'bad', ar: {} } },
  ])])
  const result = await service.getHomeRecommendation({ sections: ['styleSongs'], songLimit: 6 })
  assert.deepEqual(result.styleSongs.map(song => song.id), ['wy_1', 'wy_2', 'wy_3', 'wy_4', 'wy_5', 'wy_6'])
})

test('getHomeRecommendation：普通首页版块去掉没有封面的歌单，PC 定制版块保留', async() => {
  const resources = [
    { resourceId: 1, name: '无封面' },
    { resourceId: 2, name: '有封面', coverImgUrl: 'cover.jpg' },
  ]
  const service = home(
    [block('HOMEPAGE_BLOCK_PLAYLIST_RCMD', resources)],
    [block('PC_CUSTOMIZE_PLAYLIST_SLIDE_PAPE', resources)],
  )
  const result = await service.getHomeRecommendation({ sections: ['recommendPlaylists', 'radarPlaylists'] })
  assert.deepEqual(result.recommendPlaylists.map(item => item.id), ['2'])
  assert.deepEqual(result.radarPlaylists.map(item => item.id), ['1', '2'])
})

test('getUserPlaylists：只有 playlistId 的行按缺少标识处理', async() => {
  const account = { cookie: 'MUSIC_U=fixture', status: { isLoggedIn: true, profile: { userId: 1 } }, updatedAt: 0 }
  const service = neteaseModule(async() => ({ statusCode: 200, body: { code: 200, playlist: [{ playlistId: 5 }] } }), { value: account })
  await assert.rejects(service.getUserPlaylists(), { name: 'Error', message: '网易云歌单缺少标识' })
})

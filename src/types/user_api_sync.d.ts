declare namespace LX {
  namespace Sync {
    namespace UserApi {
      interface ApiInfo {
        id: string
        name: string
        description: string
        author: string
        homepage: string
        version: string
        allowShowUpdateAlert?: boolean
        script: string
        scriptEncoding: 'plain'
        remote?: LX.UserApi.GitHubRemote
      }

      interface Data {
        source: 'desktop'
        updatedAt: number
        apis: ApiInfo[]
      }
    }
  }
}

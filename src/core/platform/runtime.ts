import { configurePlatformRuntime } from '@/shared/platform-api/runtime'
import { md5, sha256Hex, randomInt } from './crypto'

configurePlatformRuntime({ md5, sha256Hex, randomInt })

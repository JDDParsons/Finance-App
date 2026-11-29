import { resolveTestLogin } from '../../utils/test-login'

/** Tells the sign-in page whether to offer Test login. It reveals nothing else. */
export default defineEventHandler(event => ({ enabled: resolveTestLogin(event) !== null }))

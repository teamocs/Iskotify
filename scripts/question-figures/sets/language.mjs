// Language set: group chats, social posts, posters, notices, menus, forms, comic strips.
import { comics } from './language/comics.mjs'
import { chats, forms, menus, notices } from './language/papers.mjs'
import { posters } from './language/posters.mjs'
import { posts } from './language/posts.mjs'

const at = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [`figures/${k}.png`, v]))
export const figures = { ...at(comics), ...at(chats), ...at(forms), ...at(menus), ...at(notices), ...at(posts), ...at(posters) }

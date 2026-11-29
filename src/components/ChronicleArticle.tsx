import { articleBlocks } from '../domain/articleBlocks'
import { WikiText } from './WikiText'

export function ChronicleArticle({ text }: { text: string }) {
  return <div className="chronicle-prose">{articleBlocks(text).map((block, index) => {
    if (block.kind === 'heading') {
      const Heading = block.level === 2 ? 'h2' : block.level === 3 ? 'h3' : 'h4'
      return <Heading key={index}><WikiText text={block.text} /></Heading>
    }
    if (block.kind === 'rule') return <hr key={index} />
    if (block.kind === 'list') {
      const items = block.items.map((text, item) => <li key={item}><WikiText text={text} /></li>)
      return block.ordered ? <ol key={index} start={block.start}>{items}</ol> : <ul key={index}>{items}</ul>
    }
    if (block.kind === 'quote') return <blockquote key={index}><WikiText text={block.text} /></blockquote>
    if (block.kind === 'code') return <pre key={index}><code>{block.text}</code></pre>
    return <p key={index}><WikiText text={block.text} /></p>
  })}</div>
}

import type { HTMLAttributes } from 'react'
import './Card.css'

export type CardElement = 'div' | 'section' | 'article'
export type CardPadding = 'none' | 'sm' | 'md'

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: CardElement
  padding?: CardPadding
}

export function Card({
  as = 'div',
  padding = 'md',
  className,
  children,
  ...props
}: CardProps) {
  const Tag = as
  const classes = ['ui-card', `ui-card--${padding}`, className ?? '']
    .filter(Boolean)
    .join(' ')

  return (
    <Tag className={classes} {...props}>
      {children}
    </Tag>
  )
}

# ~/.bashrc: executed by bash(1) for non-login shells.

export PS1="\u@\h:\w\$ "
export PATH="$HOME/bin:$PATH"

alias ll='ls -alF'
alias la='ls -A'
alias l='ls -CF'

# Enable color support
alias grep='grep --color=auto'

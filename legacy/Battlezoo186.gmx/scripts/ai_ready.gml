//input = ready, output = patrolling, attacking, escaping.

m = argument0

m.x_patrol = 0;
m.y_patrol = 0;

var tar = find_enemy(m,m.enemy);

if tar = -1
{
m.state = "patrolling"
}
else
{
m.state = "attacking"
m.tar = tar;
}
/*
with m
{
if hp < 0.5 * t_hp
state = "escaping";
}
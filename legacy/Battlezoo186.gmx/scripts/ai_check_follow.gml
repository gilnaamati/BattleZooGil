//input = patrol, output = patrol, ready, attacking, escaping

var m = argument0 //define variables
var check = false;

with obj_man_2
{
    if team = m.team
    {
        var captain = self.id;  
    }
}

if captain.my_ship != captain.id && point_distance(captain.x,captain.y,m.x,m.y) < m.follow_order_range
{  
    if captain.my_ship.speed > 1
    {
        check = true;    
    }
}

return check;
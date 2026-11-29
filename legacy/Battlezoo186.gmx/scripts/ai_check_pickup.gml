//input = patrol, output = patrol, ready, attacking, escaping
var follow_distance = 300;
var m = argument0 //define variables
var check = false;

with obj_man_2
{
    if team = m.team
    {
        var captain = self.id;  
    }
}

if captain.my_ship = captain.id && captain.up = true && captain.state = "in_space" && point_distance(captain.x,captain.y,m.x,m.y) < m.pickup_order_range
{  
    
    check = true;    
}

return check;
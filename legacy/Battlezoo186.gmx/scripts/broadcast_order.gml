var m = argument0;
var order = argument1;
var order_team = m.team;

with obj_u_ship_01
{
    if team = order_team
    {
        if point_distance(m.x,m.y,x,y) < radar_range
        {
            current_order = order;
            
        }
         
    }
}
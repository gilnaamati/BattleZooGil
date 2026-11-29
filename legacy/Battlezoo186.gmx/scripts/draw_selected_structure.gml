var m = argument0

var a = point_direction(m.current_pusher.x,m.current_pusher.y,m.x,m.y);
var p = m.current_pusher;

with m
{
    var closest_a = round(a/p.building_arc) * p.building_arc;
    var b_x = p.x + lengthdir_x(p.size/2,closest_a);
    var b_y = p.y + lengthdir_y(p.size/2,closest_a);
    
    draw_sprite_ext(current_sprite,team-1,b_x,b_y,1,1,closest_a,c_white,0.2);
     
}
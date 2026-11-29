//input = patrol, output = patrol, ready, attacking, escaping

var m = argument0 //define variables

with obj_man_2
{
    if team = m.team
    {
        var captain = self.id;  
    }
}


m.x_patrol = captain.x
m.y_patrol = captain.y


var warp = m.warp;
var a_tar = point_direction(m.x,m.y,m.x_patrol,m.y_patrol);
var a_t_tar = compare_angles(m.image_angle,a_tar) ;
var d_tar = point_distance(m.x,m.y,m.x_patrol,m.y_patrol);

reset_controls(m);




if a_t_tar > 0 + m.t_accel_speed //turn to face target
{
m.left = true;
}
else if a_t_tar < 0 - m.t_accel_speed
{
m.right = true;
}

if abs(a_t_tar) < 5 //if pointed in right direction, accelerate.
{
    if m.speed < warp
    {
    m.up = true;
    }
}






if ai_check_pickup(m) = false
{
    m.up = false;
    m.state = "ready";
    
}

/*
with m
{
if hp < 0.5 * t_hp
m.state = "escaping";
}
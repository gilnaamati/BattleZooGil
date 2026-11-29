//input = patrol, output = patrol, ready, attacking

var m = argument0 //define variables
var x_d = argument1;
var y_d = argument2;

with m
{

    var a_tar = point_direction(x,y,x_d,y_d);
    var a_t_tar = compare_angles(image_angle,a_tar) ;
    var d_tar = point_distance(x,y,x_d,y_d);
    
    reset_controls(self.id);
    
    if a_t_tar > 0 + t_accel_speed //turn to face target
    {
    left = true;
    }
    else if a_t_tar < 0 - t_accel_speed
    {
    right = true;
    }
    
    if abs(a_t_tar) < 5 //if pointed in right direction, accelerate.
    {
        if speed < warp
        {
        up = true;
        }
    }
        
    if d_tar < stop_distance //if close enough, stop, state = ready.
    {
    up = false;
    state = "ready";
    }


}
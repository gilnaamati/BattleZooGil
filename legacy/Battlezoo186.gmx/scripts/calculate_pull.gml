var myself = argument0;
var puller = argument1;

with puller //calculate pull
{
    if (has_pull)
    {
    var dist = point_distance(myself.x,myself.y,x,y)
        if dist < 1
        {
        dist = 1;
        }
        
        if dist < range
        {
        myself.in_pull = true;
        var r_pull = mass/(dist*10)
        var pull_dir = point_direction(myself.x,myself.y,x,y);
        var x_pull_vec = lengthdir_x(r_pull, pull_dir);
        var y_pull_vec = lengthdir_y(r_pull, pull_dir);
        
        myself.x_new_vec += x_pull_vec;
        myself.y_new_vec += y_pull_vec;
        
       } 
    }
}